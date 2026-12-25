---
title: "How I Built Forceboard with Codex"
date: "2026-12-16"
summary: "I wanted to stop updating a to-do list after every Codeforces solve. Building my own dashboard meant teaching it what counts as a good day of practice."
tags:
  - Codex
  - Codeforces
  - JavaScript
  - Open Source
draft: false
---

Suppose I solve five easy problems, four medium ones and one hard one. That’s ten problems. Have I hit my daily goal?

I’m still one medium and one hard short.

That little bit of arithmetic was surprisingly useful when I was building [Forceboard](https://forceboard.vercel.app) with Codex. It gave me a way to explain exactly what I wanted the dashboard to do when the numbers on the screen looked right individually but felt wrong together.

## The to-do list I wanted to stop updating

My original idea was to put my Codeforces profile, a green activity chart and my practice list on one page. I already had a list in Todoist. The date kept changing, the problems kept changing, and I wanted to spend less time maintaining it.

At first I asked Codex to bring the list over. Then I cut it down to a date and three targets. Finally I realised that every time I got an accepted submission, I’d already told Codeforces I’d finished the problem. Why was I telling a second app?

That changed the job of the practice list. It could calculate what I had left to do from the same submissions that powered the daily log.

## Getting the count right

I set my targets at **three easy, five medium and two hard**. My first description of the rating ranges left out two fairly important numbers. A problem rated exactly 800 or 1100 fell through the gaps.

I went back to Codex and asked it to include 800 in Easy and 1100 in Medium. Now each category starts at its minimum rating. By default, Hard starts at 1500. I can change those boundaries in Settings.

The other detail was what to do with extra solves. I wanted to see all five easy problems in my log, even though only three counted towards the goal. Here’s a simplified version of the calculation for that ten-problem day.

```js
const goals = [3, 5, 2]
const solved = [5, 4, 1]

const remaining = goals.map((goal, i) =>
  Math.max(0, goal - solved[i])
)
// [0, 1, 1]
```

Forceboard sorts accepted submissions by time and counts the first acceptance for each problem. If I come back tomorrow and submit a cleaner solution, the original solve stays on the day I earned it. Clicking a square on the heatmap shows me that day’s log and how close I came to the mix I wanted.

## Picking a daily problem I haven’t solved

Once the dashboard knew what I’d solved, I wanted it to help me decide what to solve next.

In Adaptive mode, Forceboard looks at the ratings in my last 20 solves and aims about 100 points above the middle rating. It filters out accepted problems by ID and name, then tries to avoid the last 30 daily picks. If several problems are equally close, my handle and the date break the tie.

I can also pick a difficulty myself. If I’m short one hard problem, I’d rather have a suggestion that helps me finish today’s goal.

There’s a trade-off to keeping the site usable without signing in. Codeforces can tell me when I solved a problem. It can’t tell me which problem Forceboard suggested on Tuesday. The browser saves that assignment, so my challenge history stays on that device. A late solve shows up in history, but it doesn’t repair a missed streak.

## What I changed after using it

I spent a surprising amount of time on the top-right corner. I wanted something I could play with between problems. I asked Codex for a rotating 3D graph, then added trees, heaps and eventually nine structures in total. After adding controls to switch between them, I asked it to take the left and right arrows back out. A dropdown and an automatic cycle were enough.

The more useful feedback came from clicking a contest link. I wanted to register for a round and kept landing on an ICPC problem. The links pointed at contest rooms. We changed them to open the [Codeforces schedule](https://codeforces.com/contests), where I could actually see when registration opened.

Then there was the wait every time I opened the dashboard. Codex traced it to two things. The contest card had a three-second delay built in, and the daily problem waited for my profile details before checking my submissions.

I could check my solves before my profile photo loaded. And everyone sees the same public contest schedule, so why fetch it separately for each handle? We moved the schedule into a small cached Vercel Function and gave submission history priority in the browser. Now I can see today’s saved pick while its status refreshes. A new pick still waits for the latest solves.

## What worked for me with Codex

I’d describe a change, Codex would edit the JavaScript and run the tests, and I’d use the deployed version. One of my shortest requests was to include 800 in Easy and 1100 in Medium. You can see where that conversation ended up in the [profile tests](https://github.com/msaimanish/forceboard/blob/main/test/profiles.cjs). They check 1099 alongside 1100 and 1499 alongside 1500. If a later edit moves a boundary by one point, that test will catch it.

The [challenge tests](https://github.com/msaimanish/forceboard/blob/main/test/challenges.cjs) cover situations I didn’t want to wait around to reproduce, like a streak crossing into a new month or a browser refusing to save the problem catalogue.

If I started again, I’d give Codex the ten-problem example in my first message. It says more about the dashboard I wanted than a list of features ever did.

You can [try Forceboard](https://forceboard.vercel.app) by entering your Codeforces handle in Settings. The [source and tests are on GitHub](https://github.com/msaimanish/forceboard) if you’d like to change the rules for your own practice.
