---
title: "How I Built GHOSTNET for the Gaps Between Connections"
date: "2026-12-16"
summary: "A report leaves one phone, reaches another and still has a long way to go. I used Kotlin, Python, Codex and Kiro to explore what an offline app can honestly tell its sender."
tags:
  - Android
  - Distributed Systems
  - Codex
  - Kiro
draft: false
---

Seventeen seconds into the [GHOSTNET replay](https://ghostnet-rust.vercel.app/replay/), phone B has a copy of a report from phone A. If I put a green tick on A’s screen now, what would the person holding it think had happened?

The coordinator won’t see that report for another 119 seconds. In a different run, it might never get there.

That gap is the part of GHOSTNET I find most interesting. Getting a message across a broken network is one problem. Deciding what I can tell the sender along the way is another.

## A phone can carry a message

I built GHOSTNET as a prototype for connectivity exercises. Imagine someone filling out an incident report on an Android phone with no internet connection. Their phone might never come within reach of the laptop collecting reports. Someone else might walk past them and later reach that laptop.

I wanted those two encounters to be enough. The phones don’t have to stay connected, and the laptop can be somewhere else entirely when the report is written.

This is called **store and forward**. The first phone encrypts and signs the report and saves it locally using Room. When the two phones meet, they can exchange an encrypted envelope over Android’s Nearby Connections API. The second phone can carry it without needing to read the report. A relay can later hand it to the local coordinator over a LAN or USB connection.

I used Kotlin for the Android app and shared the protocol code with a simulator that runs on the JVM. On the laptop, a Python service built with FastAPI stores reports in SQLite. The dashboard gives a local operator a place to review them.

## The bug that made me rethink the queue

The natural place to look for reports waiting for an update seemed to be the outgoing queue. Then we found a case where a phone could remove a report from that queue and lose its way to the acknowledgement.

The mistake was treating two different questions as if they had the same answer.

- Which reports does this phone still need to carry?
- Which reports did the person using this phone write?

A report can disappear from the first list and still belong on the second. The fix was to include the IDs of locally authored reports when the phone asks the coordinator for updates, even after the outgoing copy is gone.

The [Android regression test](https://github.com/msaimanish/ghostnet/blob/main/android-app/src/androidTest/kotlin/ghostnet/android/GatewayTest.kt) removes the local copy and acknowledgement, then checks whether the phone can recover the acknowledgement from the coordinator. I like that test because it starts with the part of the system that’s missing.

## Following one report through a dropped packet

I used **Codex** to build and audit the initial prototype. Later, I used **Kiro** to turn a packet drop the simulator could already produce into a scenario anyone could explore in a browser.

The simulator gave us a particularly useful example. Here are four moments from the [recorded run](https://github.com/msaimanish/ghostnet/blob/main/artifacts/traces/loss.jsonl). All times are on the simulator’s clock.

- **T+11 seconds.** The first transfer from A to B drops.
- **T+17 seconds.** A retries. B stores the envelope.
- **T+136 seconds.** D hands the report to coordinator C, which imports it.
- **T+166 seconds.** A signed review update makes its way back to A through B.

That last event is easy to overlook. The coordinator can finish its work while the sender is still out of reach. The update needs a journey of its own.

I ended up with four labels for the sender. **Queued** means the report is saved on the phone. **With relay** means another phone has confirmed it stored a copy. **Received** means the coordinator has acknowledged it. **Reviewed** means a human review update has reached the sender.

Those updates can even arrive out of order. If a signed review reaches the phone first, the app can show it immediately. Making someone wait for an earlier receipt would hide the most useful thing the phone already knows.

## Teaching the replay to forget the ending

The browser downloads the whole run up front. That created a small design problem. At the eleven-second mark, the code already knows the retry will succeed. The person watching shouldn’t know that yet.

Kiro helped build the [timeline logic](https://github.com/msaimanish/ghostnet/blob/main/dashboard/app/lossSummary.ts) that distinguishes an event still ahead of the playhead from one that never appears in the run. Codex helped check the layout and added a browser test for the replay running on a static server.

You can try this yourself. Open the [replay](https://ghostnet-rust.vercel.app/replay/), choose **Packet loss** and select **Show outcome**. Then move the timeline back to the first drop. Watch what happens to the retry and delivery indicators.

The public demo uses synthetic events. I kept it separate from the local coordinator so anyone can explore the sequence without a pair of phones or access to an operator’s dashboard. The [development journal](https://github.com/msaimanish/ghostnet/blob/main/docs/kiro-journal.md) records how we checked that repeated runs produced the same trace.

## What the green tick can promise

A repeatable simulation makes it easy to examine a failure one event at a time. It can’t tell me whether two real phones will stay in range long enough to complete an exchange. GHOSTNET is an exercise prototype, and delivery depends on those encounters. For an actual emergency, use official emergency services.

If I were holding phone A at seventeen seconds, I’d want to see **With relay**. Two words tell me what worked and leave room for what’s still uncertain.

[Explore the source on GitHub](https://github.com/msaimanish/ghostnet) or [play the demo](https://ghostnet-rust.vercel.app/replay/).
