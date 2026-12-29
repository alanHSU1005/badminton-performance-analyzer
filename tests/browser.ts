// Shared setup for the component tests, which run in jsdom.
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { MotionGlobalConfig } from "motion/react";
import { afterEach, beforeEach, vi } from "vitest";

export function useComponentTestEnvironment() {
  beforeEach(() => {
    MotionGlobalConfig.skipAnimations = true;
    Element.prototype.scrollIntoView = vi.fn(); // jsdom does not implement it
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}

export const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
export const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
// The sub-tab content only appears after the previous one has animated out.
export async function openQna() {
  click(/動作修正Q&A門診/);
  await screen.findByPlaceholderText(/我打高遠球/);
}
export const struggleBox = () => screen.getByPlaceholderText(/我打高遠球/) as HTMLTextAreaElement;
export const followUpBox = () => screen.getByLabelText(/繼續追問/) as HTMLTextAreaElement;

// Stands in for the server, so no test reaches the network. `answer` is called once per request.
export function fakeFetch(answer: (call: number) => string | Promise<string> = (call) => `回答${call}`) {
  let calls = 0;
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => {
    const call = ++calls;
    return new Response(JSON.stringify({ result: await answer(call) }), { status: 200 });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
