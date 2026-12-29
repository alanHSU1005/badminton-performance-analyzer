// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { describe, expect, it } from "vitest";
import TacticalAdvisor from "../src/components/TacticalAdvisor.js";
import { MAX_ANSWER_TEXT, MAX_FOLLOWUPS } from "../src/limits.js";
import { click, fakeFetch, followUpBox, openQna, struggleBox, type, useComponentTestEnvironment } from "./browser.js";

useComponentTestEnvironment();

const bodyOf = (fetch: ReturnType<typeof fakeFetch>, call: number) => JSON.parse(fetch.mock.calls[call][1].body as string);

// Renders the page and gets the first diagnosis on screen.
async function diagnose(fetch = fakeFetch()) {
  render(<TacticalAdvisor />);
  await openQna();
  type(struggleBox(), "反手發不上力");
  click("技術診斷與矯正");
  await screen.findByText("回答1");
  return fetch;
}

async function followUp(question: string, expected: string) {
  type(followUpBox(), question);
  click("送出追問");
  await screen.findByText(expected);
}

describe("動作 Q&A 的持續追問", () => {
  it("還沒有診斷結果時沒有追問框", async () => {
    render(<TacticalAdvisor />);
    await openQna();
    expect(screen.queryByLabelText(/繼續追問/)).toBeNull();
  });

  it("每次追問附上之前的對話，回答接在下面", async () => {
    const fetch = await diagnose();
    await followUp("手肘呢？", "回答2");
    await followUp("握拍呢？", "回答3");

    expect(fetch.mock.calls[2][0]).toBe("/api/gemini/followup-qna");
    expect(bodyOf(fetch, 2)).toEqual({
      category: "正手高遠球與殺球",
      history: [
        { question: "反手發不上力", answer: "回答1" },
        { question: "手肘呢？", answer: "回答2" },
      ],
      question: "握拍呢？",
    });
    expect(screen.getByText("回答2")).toBeDefined();
    expect(followUpBox().value).toBe("");
  });

  it(`追問 ${MAX_FOLLOWUPS} 次後收起輸入框`, async () => {
    const fetch = await diagnose();
    for (let i = 1; i <= MAX_FOLLOWUPS; i++) await followUp(`追問${i}`, `回答${i + 1}`);

    expect(screen.queryByLabelText(/繼續追問/)).toBeNull();
    expect(screen.getByText(new RegExp(`已用完 ${MAX_FOLLOWUPS} 次追問`))).toBeDefined();
    expect(screen.getByRole("button", { name: "重新開始" })).toBeDefined();
    expect(fetch).toHaveBeenCalledTimes(1 + MAX_FOLLOWUPS);
  });

  it("重新開始會清掉對話和輸入", async () => {
    const fetch = await diagnose();
    await followUp("手肘呢？", "回答2");
    click("重新開始");

    await waitFor(() => expect(screen.queryByText("回答1")).toBeNull());
    expect(screen.queryByText("回答2")).toBeNull();
    expect(struggleBox().value).toBe("");

    type(struggleBox(), "新的問題");
    click("技術診斷與矯正");
    await screen.findByText("回答3");
    await followUp("再問", "回答4");
    expect(bodyOf(fetch, 3).history).toEqual([{ question: "新的問題", answer: "回答3" }]);
  });

  it("重新開始後才回來的追問回答會被忽略", async () => {
    let finish!: (text: string) => void;
    await diagnose(fakeFetch((call) => (call === 2 ? new Promise<string>((resolve) => (finish = resolve)) : `回答${call}`)));
    type(followUpBox(), "手肘呢？");
    click("送出追問");
    await screen.findByText("教練回覆中…");
    click("重新開始");
    await act(async () => {
      finish("遲到的回答");
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(screen.queryByText("遲到的回答")).toBeNull();
    expect(screen.queryByText("回答1")).toBeNull();

    type(struggleBox(), "新的問題");
    click("技術診斷與矯正");
    await screen.findByText("回答3");
    expect(screen.queryByText("遲到的回答")).toBeNull();
    expect(screen.queryByText("手肘呢？")).toBeNull();
  });

  it("切換子分頁後對話還在", async () => {
    await diagnose();
    await followUp("手肘呢？", "回答2");
    click(/雙人對戰戰術沙盤/);
    await waitFor(() => expect(screen.queryByText("回答2")).toBeNull());
    await openQna();
    expect(await screen.findByText("回答2")).toBeDefined();
  });

  it("追問失敗時顯示錯誤並保留輸入，可以再送一次", async () => {
    const fetch = await diagnose();
    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ error: "分析次數過於頻繁" }), { status: 429 }));
    type(followUpBox(), "手肘呢？");
    click("送出追問");

    expect((await screen.findByRole("alert")).textContent).toContain("過於頻繁");
    expect(followUpBox().value).toBe("手肘呢？");
    expect(screen.getByText(new RegExp(`還可以問 ${MAX_FOLLOWUPS} 次`))).toBeDefined();

    click("送出追問");
    await screen.findByText("回答2");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("過長的回答截到上限再送回，避免追問被拒絕", async () => {
    const long = "長".repeat(MAX_ANSWER_TEXT + 500);
    const fetch = fakeFetch((call) => (call === 1 ? long : "回答2"));
    render(<TacticalAdvisor />);
    await openQna();
    type(struggleBox(), "反手發不上力");
    click("技術診斷與矯正");
    await screen.findByLabelText(/繼續追問/);
    await followUp("手肘呢？", "回答2");
    expect(bodyOf(fetch, 1).history[0].answer).toHaveLength(MAX_ANSWER_TEXT);
  });
});
