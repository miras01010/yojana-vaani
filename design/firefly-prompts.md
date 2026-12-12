# Firefly: step-by-step guide for the scheme pictures

You'll make **7 pictures**. Each takes about 2 minutes. Do them one at a time, top to bottom.

> Firefly's menu names change between versions. If a label below isn't word-for-word what you see, pick the closest match.

---

## Part A: set up once (about 3 minutes)

1. Open **https://firefly.adobe.com** in Chrome or Edge and sign in with your Adobe account.
2. Click **Text to image**. It may also be called *Generate image*.
3. **Model:** open the model picker, usually at the top of the left panel.
   - Choose the **newest Adobe "Firefly Image" model**, the one with the highest number (for example *Firefly Image 4*, or *Image 5* if you see it).
   - If there is an **"Ultra"** version, you can pick it for slightly better detail.
   - **Don't pick a partner model** (Google, OpenAI, Flux, Ideogram and so on). They use more credits, and many don't support the style reference in step 6, which keeps the pictures matching.
4. **Aspect ratio:** **Square (1:1)**.
5. **Content type:** **Art**, not Photo.
6. **Style reference:** this is the most important setting.
   - Find **Style** → **Reference** → **Upload image**. It may also say *Browse* or show a "+".
   - Upload this file: `D:\HackOdisha\yojana-saathi\public\art\kisan.png` (the farmer holding paddy).
   - Set **Strength** to about **70–80%**.
7. **Effects / Style presets:** leave them **all off**. The style reference does the work.
8. **Visual intensity**, if you see it: leave it in the **middle**.
9. **Number of images:** **4**, so you can choose the best one.

Firefly keeps these settings between prompts. Check that the style reference is still attached before each new picture.

---

## Part B: for each picture (repeat 7 times)

1. Click into the **prompt box** and delete anything already there.
2. Paste **the picture's prompt from the table**, then a space, then **the style line**. Both are below.
3. Click **Generate** and wait about 10–20 seconds.
4. Check the 4 results with this list. Reject one if:
   - it contains **any text or letters**;
   - the background isn't **plain cream/off-white** (busy scenery behind the people is bad);
   - the hands or faces look broken (extra fingers, melted faces);
   - the figure is cut off at the edge.
5. If none of the 4 pass, click **Generate** again. Same prompt, new results.
6. Hover over the best one → click **Download** (the ↓ icon). Choose **PNG** if it asks.
   - If it asks about **Content Credentials**, keep them on; that's fine.
   - If there's a **2K / 4K / Upscale** option, it's not needed. The standard size is plenty.
7. Open your **Downloads** folder and **rename** the file to the exact name in the table: all lowercase, with `.png` at the end.
8. **Move** it into: `D:\HackOdisha\yojana-saathi\public\art\`

When all 7 are in that folder, check that they look right in the app.

---

## The style line (paste after every prompt)

```
Refined modern Odisha Pattachitra folk-painting style: bold dark outlines, flat rich colours, delicate leaf ornament, centred, on a plain flat cream background (#FFFBF2) with nothing else behind. Palette: deep indigo, turmeric yellow, sindoor red, leaf green, cream. No text, no letters, no border, no watermark.
```

## The 7 pictures

**1. `pension.png`** (Atal Pension, Madhu Babu Pension)
```
An elderly Odia couple sitting contentedly on a woven charpai under a small tree; the grandmother wears a white-and-red saree, the grandfather holds a walking stick.
```

**2. `women.png`** (Subhadra Yojana, PM Matru Vandana)
```
A smiling young Odia woman in a Sambalpuri ikat saree holding a small cloth purse, a baby on her hip.
```

**3. `housing.png`** (PM Awas Yojana – Gramin)
```
A family standing proudly in front of a new small pucca brick house with a tiled roof and a painted doorway, a marigold garland over the door.
```

**4. `gas.png`** (PM Ujjwala Yojana)
```
An Odia woman cooking on a clean blue-flame gas stove with a red LPG cylinder beside it, in a simple village kitchen.
```

**5. `insurance.png`** (PM Jeevan Jyoti and PM Suraksha Bima)
```
A protective pair of open hands sheltering a small Odia family of four, with a lotus beneath them.
```

**6. `education.png`** (Post-Matric Scholarship)
```
A tribal Odia girl student in school uniform reading a book, a schoolbag at her side and a lamp glowing beside her.
```

**7. `artisan.png`** (PM Vishwakarma)
```
An Odia artisan at work: a potter shaping a clay pot on a wheel, with tools and finished pots around him.
```

---

## Optional: sharper versions of the existing three

The current `kisan.png`, `kalia.png` and `health.png` are only 200 px wide. If you have time, make new ones with the same steps and **save them over the old files** (same names):
- `kisan.png`: `A smiling Odia farmer holding a bundle of golden paddy sheaves, a few rupee coins at his feet.`
- `kalia.png`: `A woman farmer in a Sambalpuri ikat saree planting green paddy seedlings in a small flooded field.`
- `health.png`: `A kind doctor with a stethoscope caring for an Odia family (mother, father and child) in front of a small village health centre with a red cross.`

For these three, **remove the style reference first**. Otherwise Firefly copies the old picture too closely.

## Common mistakes

- **Wrong file name:** `Pension.png`, `pension (1).png` or `pension.jpg` won't be found. It must be exactly `pension.png`.
- **Wrong folder:** it must be `public\art`, not `public` and not `design`.
- **Photo instead of Art:** you'll get realistic photos that clash with the rest.
- **Letters in the image:** Firefly sometimes adds fake writing. Reject those and generate again.
