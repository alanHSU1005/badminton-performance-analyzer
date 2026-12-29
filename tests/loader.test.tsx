// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RacketAdvisor from "../src/components/RacketAdvisor.js";
import StarTwin from "../src/components/StarTwin.js";
import TacticalAdvisor from "../src/components/TacticalAdvisor.js";
import { BadmintonLoader } from "../src/components/UiComponents.js";
import { click, openQna, struggleBox, type, useComponentTestEnvironment } from "./browser.js";

useComponentTestEnvironment();

// Only the clock and intervals are faked, so testing-library and the animations keep working.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
});
afterEach(() => {
  vi.useRealTimers();
});

const wait = (seconds: number) => act(() => void vi.advanceTimersByTime(seconds * 1000));
const waited = (seconds: number) => screen.queryByText(`已等待 ${seconds} 秒，通常約 30–60 秒`);
const slow = () => screen.queryByText("比平常久，最多等 2 分鐘");

describe("BadmintonLoader", () => {
  it("每秒更新已等待的秒數", () => {
    render(<BadmintonLoader message="分析中" />);
    expect(waited(0)).not.toBeNull();
    wait(1);
    expect(waited(1)).not.toBeNull();
    wait(44);
    expect(waited(45)).not.toBeNull();
  });

  it("超過 60 秒才改成比平常久", () => {
    render(<BadmintonLoader message="分析中" />);
    wait(60);
    expect(waited(60)).not.toBeNull();
    expect(slow()).toBeNull();

    wait(1);
    expect(slow()).not.toBeNull();
    expect(screen.queryByText(/已等待/)).toBeNull();
    wait(60);
    expect(slow()).not.toBeNull();
  });

  it("沒有模型名稱、輪播提示、百分比和進度條", () => {
    const { container } = render(<BadmintonLoader message="分析中" />);
    for (let i = 0; i < 4; i++) {
      expect(container.textContent).not.toMatch(/gemini|calculating|💡|%/i);
      expect(screen.queryByRole("progressbar")).toBeNull();
      wait(3);
    }
  });

  it("有給開始時間時，從那時算起", () => {
    render(<BadmintonLoader message="分析中" startedAt={Date.now() - 25_000} />);
    expect(waited(25)).not.toBeNull();
  });

  it("離開畫面時清除計時器", () => {
    const { unmount } = render(<BadmintonLoader message="分析中" />);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

// Every page that waits for the model. The request never settles unless a test says so.
const pages = [
  {
    name: "球星配對",
    start: async () => {
      render(<StarTwin />);
      type(screen.getByLabelText(/打法及球風/), "喜歡後場重殺");
      click("進行球星相似性比對");
    },
  },
  {
    name: "球拍推薦",
    start: async () => {
      render(<RacketAdvisor />);
      click(/深度力學裝備配置報告/);
    },
  },
  {
    name: "戰術分析",
    start: async () => {
      render(<TacticalAdvisor />);
      click("推演並生成個人化克制戰術報告");
    },
  },
  {
    name: "動作 Q&A",
    start: async () => {
      render(<TacticalAdvisor />);
      await openQna();
      type(struggleBox(), "反手發不上力");
      click("技術診斷與矯正");
    },
  },
];

describe("各頁面的等待畫面", () => {
  let respond: (response: Response) => void;
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => (respond = resolve))));
  });

  it.each(pages)("$name：顯示秒數，拿到回答後清除計時器", async ({ start }) => {
    await start();
    wait(7);
    expect(waited(7)).not.toBeNull();

    await act(async () => respond(new Response(JSON.stringify({ result: "分析完成" }))));
    await screen.findByText("分析完成");
    expect(screen.queryByText(/已等待/)).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    ["戰術分析", pages[2], /動作修正Q&A門診/, /雙人對戰戰術沙盤/],
    ["動作 Q&A", pages[3], /雙人對戰戰術沙盤/, /動作修正Q&A門診/],
  ])("%s：切換子分頁再回來，秒數接著算", async (_name, page, away, back) => {
    await page.start();
    wait(20);
    click(away);
    await waitFor(() => expect(screen.queryByText(/已等待/)).toBeNull());
    wait(15);
    click(back);
    await screen.findByText(/已等待/);
    expect(waited(35)).not.toBeNull();
  });
});
