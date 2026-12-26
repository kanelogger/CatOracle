import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Atlas } from "../src/components/game/atlas";
import { CardMeaning } from "../src/components/game/card-meaning";
import { TAROT } from "../src/lib/ritual/tarot";

describe("从结果页查看牌义", () => {
  for (const reversed of [false, true]) {
    const side = reversed ? "逆位" : "正位";
    it(`抽到${side}时只显示本牌、两个方向按钮和当前牌义`, () => {
      const card = TAROT[18];
      const html = renderToStaticMarkup(createElement(Atlas, { initial: { index: card.index, reversed } }));
      expect(html).toContain(`aria-label="${card.name} · ${side}"`);
      expect(html.match(/<button\b/g)).toHaveLength(2);
      expect(html).toContain(`aria-pressed="true">${side}</button>`);
      expect(html).toContain(`aria-pressed="false">${reversed ? "正位" : "逆位"}</button>`);
      expect(html.match(/data-card-meaning=/g)).toHaveLength(1);
      expect(html).toContain(renderToStaticMarkup(createElement(CardMeaning, { card, reversed })));
      expect(html).not.toMatch(/<nav|<details|<dialog|<figcaption|<h4>试一试/);
    });
  }
});
