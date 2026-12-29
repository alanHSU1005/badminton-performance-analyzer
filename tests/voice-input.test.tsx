// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import StarTwin from "../src/components/StarTwin.js";
import TacticalAdvisor from "../src/components/TacticalAdvisor.js";
import { MAX_FREE_TEXT } from "../src/limits.js";
import { click, fakeFetch, followUpBox, openQna, struggleBox, type, useComponentTestEnvironment } from "./browser.js";

useComponentTestEnvironment();

// Records each recognizer the page creates, so a test can play the browser's part.
function fakeSpeech(globalName = "SpeechRecognition") {
  const created: FakeRecognition[] = [];
  class FakeRecognition {
    lang = "";
    onresult: ((event: any) => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    start = vi.fn();
    stop = vi.fn(() => this.onend?.());
    abort = vi.fn(() => this.onend?.());
    constructor() {
      created.push(this);
    }
    say(text: string) {
      act(() => this.onresult?.({ resultIndex: 0, results: [[{ transcript: text }]] }));
    }
    fail(error: string) {
      act(() => {
        this.onerror?.({ error });
        this.onend?.();
      });
    }
  }
  vi.stubGlobal(globalName, FakeRecognition);
  return created;
}

const voiceButtons = () => screen.queryAllByRole("button", { name: /語音輸入|停止聆聽/ });

async function openQnaWithMic() {
  render(<TacticalAdvisor />);
  await openQna();
}

describe("語音輸入", () => {
  it("瀏覽器不支援時，四個輸入框都沒有按鈕", async () => {
    fakeFetch();
    render(<StarTwin />);
    expect(voiceButtons()).toHaveLength(0);

    render(<TacticalAdvisor />);
    expect(voiceButtons()).toHaveLength(0);
    await openQna();
    type(struggleBox(), "反手發不上力");
    click("技術診斷與矯正");
    await screen.findByLabelText(/繼續追問/);
    expect(voiceButtons()).toHaveLength(0);
  });

  it.each(["SpeechRecognition", "webkitSpeechRecognition"])("支援 %s 時顯示按鈕，以 zh-TW 辨識", async (globalName) => {
    const created = fakeSpeech(globalName);
    await openQnaWithMic();
    click("語音輸入");

    expect(created[0].lang).toBe("zh-TW");
    expect(created[0].start).toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("聆聽中");
  });

  it("結果接在原本的文字後面，可以修改，不自動送出", async () => {
    const fetch = fakeFetch();
    const created = fakeSpeech();
    await openQnaWithMic();
    type(struggleBox(), "打反手時，");
    click("語音輸入");
    created[0].say("手肘會痛");

    expect(struggleBox().value).toBe("打反手時，手肘會痛");
    type(struggleBox(), "打反手時手肘會痛");
    expect(struggleBox().value).toBe("打反手時手肘會痛");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("辨識結果不超過輸入上限", async () => {
    const created = fakeSpeech();
    await openQnaWithMic();
    click("語音輸入");
    created[0].say("長".repeat(MAX_FREE_TEXT + 100));
    expect(struggleBox().value).toHaveLength(MAX_FREE_TEXT);
  });

  it("追問框也能用語音輸入", async () => {
    const fetch = fakeFetch();
    const created = fakeSpeech();
    await openQnaWithMic();
    type(struggleBox(), "反手發不上力");
    click("技術診斷與矯正");
    await screen.findByLabelText(/繼續追問/);

    const mics = voiceButtons();
    act(() => mics[mics.length - 1].click());
    created[0].say("手肘呢");
    expect(followUpBox().value).toBe("手肘呢");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("拒絕麥克風權限時顯示提示，再按一次會重試並清掉提示", async () => {
    const created = fakeSpeech();
    await openQnaWithMic();
    click("語音輸入");
    created[0].fail("not-allowed");

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("權限被拒絕");
    expect(alert.textContent).toContain("允許麥克風");

    click("語音輸入");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(created).toHaveLength(2);
  });

  it.each([
    ["service-not-allowed", "不允許使用語音辨識"],
    ["no-speech", "沒有聽到聲音"],
    ["audio-capture", "找不到麥克風"],
    ["network", "連不上"],
    ["something-else", "語音辨識失敗"],
  ])("錯誤 %s 時顯示對應提示", async (error, message) => {
    const created = fakeSpeech();
    await openQnaWithMic();
    click("語音輸入");
    created[0].fail(error);
    expect(screen.getByRole("alert").textContent).toContain(message);
  });

  it("再按一次停止聆聽", async () => {
    const created = fakeSpeech();
    await openQnaWithMic();
    click("語音輸入");
    click("停止聆聽");
    expect(created[0].stop).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "語音輸入" })).toBeDefined();
  });

  it("換技術類別時中止聆聽", async () => {
    const created = fakeSpeech();
    await openQnaWithMic();
    click("語音輸入");
    fireEvent.click(screen.getByRole("heading", { name: "反手大角突破" }));

    await waitFor(() => expect(created[0].abort).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "語音輸入" })).toBeDefined();
  });
});
