import { presetHosts } from "../providers";

const HOSTNAME = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/u;

/**
 * Exact hostnames the server may forward to: every built-in preset plus the
 * deployer's EXTRA_MODEL_HOSTS. Visitors cannot extend this list, and there is
 * no wildcard or suffix matching, so the proxy cannot reach arbitrary networks.
 */
export function trustedModelHosts(extra: string | undefined = process.env.EXTRA_MODEL_HOSTS): string[] {
  const deployer = (extra ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter((host) => HOSTNAME.test(host));
  return [...new Set([...presetHosts(), ...deployer])];
}
