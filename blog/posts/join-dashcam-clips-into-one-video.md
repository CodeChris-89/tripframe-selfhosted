---
title: How to join dashcam clips into one video
description: Dashcams cut a drive into 1 to 3 minute files. How to join the clips of a trip into one video without re-encoding, and when to export just a part.
date: 2026-12-12
---

A one-hour drive is not one file. Most dashcams record in short pieces of one, two or three minutes, so a single trip can be thirty or more clips, and the front and rear cameras double that. That is handy for loop recording, but awkward when you want to send a whole journey to someone, keep a memory of a road trip or hand over the full run-up to an incident.

This guide covers how to put those clips back together, and when you should not.

## Why clips are split

Loop recording works by writing short files and deleting the oldest ones when the card is full. Short files also mean that a power cut or a damaged card costs you a minute, not the whole drive. The cost is that every trip arrives as a long list of files, which you can see how to read in [dashcam file names explained](/blog/dashcam-file-names-explained/).

## Join without re-encoding

There are two ways to merge clips.

| Method | Quality | Speed |
| --- | --- | --- |
| Join without re-encoding | Identical to the originals | Fast, limited by disk speed |
| Re-encode into a new file | Slightly lower, every time | Slow, heavy on the processor |

Re-encoding decodes and compresses every frame again, which costs a little quality and a lot of time. Joining without re-encoding simply places the existing video data one clip after another in a new file. It works because all clips from one camera on one trip share the same codec, resolution and frame rate.

## Join a trip in Tripframe

Tripframe groups clips that follow each other into a trip, with a start and end time and a length. You can join the clips of a trip into one video without re-encoding, and save the route as a GPX file alongside it.

1. Open [the app](/app/) and choose the folder or the SD card.
2. Find the trip in the library. Filters for camera and recording type help you leave out event or parking clips if you only want the drive.
3. Choose the option to join the trip into one video and pick where to save it.

Everything happens in your browser on your own computer. Nothing is uploaded. Chrome and Edge on a laptop or desktop give the full experience.

## Export only a part

Often you do not want the whole hour. You want the thirty seconds around a near miss. In Tripframe you can export part of a clip, and save it faster, slower or backwards, with or without sound. You can also save a clip as a video in the layout you see on screen: one camera, picture in picture or side by side. If the moment crosses a clip boundary, join the trip first and then work from there, or export each part separately.

If the footage is for an insurer or the police, keep the untouched originals and share a trimmed copy. The reasons are in [how to save dashcam footage for insurance](/blog/save-dashcam-footage-for-insurance/).

## Things to check

- **Front and rear are separate cameras.** Check the result for each camera you need, and keep the layout in mind if you want both views in one picture.
- **Playback problems.** If a clip shows an error instead of a picture, it is probably H.265. See [how to play H.265 dashcam video](/blog/play-h265-hevc-dashcam-video/).
- **Gaps are real.** Tripframe groups clips that follow each other. If the camera was off for a while, for example during a stop with the engine off, expect a new trip rather than one continuous video.
- **Disk space.** A joined video is about as large as the sum of the clips. A long 4K trip can run to many gigabytes.
- **GPS depends on the brand.** The route appears for Viofo and other Novatek-based cameras, BlackVue and GoPro. Tripframe cannot yet read GPS from Thinkware, Nextbase, Garmin or 70mai, though the video still plays and joins normally.

## What Tripframe does not do

It does not change camera settings, and it does not repair damaged files. If a clip will not play at all, the card or the file is the problem, not the viewer. Check [how often to format your SD card](/blog/how-often-format-dashcam-sd-card/) if you suspect wear.

Other ways to join clips exist, such as a general video editor or a command line tool, and they are the better choice if you want to add titles, music or cuts between scenes. For a plain, lossless copy of a whole trip, a viewer that already knows which clips belong together saves the sorting.

See all the tools on the [features page](/features/), or open the [app](/app/) and try it on your own footage.
