// One local, transparent drawing buffer per active portrait worker.
// Input positions and lighting are the same as the software rasteriser.
type Source = { width: number; height: number; data: Uint8ClampedArray };
type Point = { x: number; y: number; light: number };
type Contact = { mask: OffscreenCanvas; side: number; x: number; y: number };
type Shadow = { left: number; right: number; load: number };

const vertex = `#version 300 es
layout(location=0) in vec2 pixel;
layout(location=1) in vec2 uv;
layout(location=2) in float light;
uniform vec2 size;
out vec2 coord;
out float radiance;
void main() {
  gl_Position = vec4(pixel / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  coord = uv;
  radiance = light;
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 coord;
in float radiance;
uniform sampler2D pigment;
uniform float opacity;
out vec4 colour;
void main() {
  // Sample straight RGBA, just as the CPU does for a whisker crossing
  // the mask. Premultiply exactly once, after applying the local light.
  vec4 ink = texture(pigment, coord);
  float a = ink.a * opacity;
  colour = vec4(min(ink.rgb * radiance, vec3(1.)) * a, a);
}`;

export function meshRenderer(
  [left, top, w, h]: readonly number[],
  tex: Uint8ClampedArray,
  plate: Uint8ClampedArray,
  nodes: readonly { u: number; v: number }[],
  triangles: number[],
  visible: number[],
  contacts: Contact[],
) {
  const canvas = new OffscreenCanvas(w, h);
  const gl = canvas.getContext("webgl2", {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.uniform2f(gl.getUniformLocation(program, "size"), w, h);
  const opacity = gl.getUniformLocation(program, "opacity");
  gl.disable(gl.DITHER);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const texture = ({ width, height, data }: Source) => {
    const map = gl.createTexture();
    if (!map) throw Error("No portrait texture");
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return map;
  };
  const background = texture({ width: w, height: h, data: plate });
  const fur = texture({ width: w, height: h, data: tex });
  const shadows = contacts.map(({ mask }) =>
    texture(mask.getContext("2d")!.getImageData(0, 0, mask.width, mask.height)),
  );

  // Interleave projected x/y, original texture coordinates and light.
  // Append three strips for the background and two planted paw shadows.
  const vertices = new Float32Array((nodes.length + 4 + 4 * contacts.length) * 5);
  const strip = (at: number, x: number, y: number, width: number, height: number) => {
    for (let i = 0; i < 4; i++) {
      const k = (at + i) * 5, u = i & 1, v = i >> 1;
      vertices[k] = x + u * width;
      vertices[k + 1] = y + v * height;
      vertices[k + 2] = u;
      vertices[k + 3] = v;
      vertices[k + 4] = 1;
    }
  };
  strip(nodes.length, 0, 0, w, h);
  for (const i of visible) {
    vertices[i * 5 + 2] = nodes[i].u / w;
    vertices[i * 5 + 3] = nodes[i].v / h;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 2 ? 1 : 2, gl.FLOAT, false, 20, i * 8);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
  if (gl.getError() !== gl.NO_ERROR) return;

  return (projected: Point[], loads: Shadow[]) => {
    if (gl.isContextLost()) return;
    for (const i of visible) {
      const p = projected[i], k = i * 5;
      vertices[k] = p.x - left;
      vertices[k + 1] = p.y - top;
      vertices[k + 4] = p.light;
    }
    for (let i = 0; i < loads.length; i++) {
      const { mask, x, y } = contacts[i], inset = loads[i];
      strip(nodes.length + 4 + 4 * i, x + inset.left, y, mask.width - inset.left - inset.right, mask.height);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(opacity, 1);
    gl.bindTexture(gl.TEXTURE_2D, background);
    gl.drawArrays(gl.TRIANGLE_STRIP, nodes.length, 4);
    gl.bindTexture(gl.TEXTURE_2D, fur);
    gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    for (let i = 0; i < loads.length; i++) {
      gl.uniform1f(opacity, loads[i].load);
      gl.bindTexture(gl.TEXTURE_2D, shadows[i]);
      gl.drawArrays(gl.TRIANGLE_STRIP, nodes.length + 4 + 4 * i, 4);
    }
    const image = canvas.transferToImageBitmap();
    if (!gl.isContextLost()) return image;
    image.close();
  };
}
