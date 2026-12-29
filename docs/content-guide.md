# Content guide

For FIRA HQ, category admins, league chairs and national committees: how to
publish on the site **without writing code**.

Everything on the site — news, events, leagues, rules, committees, the menu —
is a form in the editor at **[firaworldcup.org/admin](https://www.firaworldcup.org/admin/)**
(the Iran committee's is at iran.firaworldcup.org/admin). Saving publishes:
the site rebuilds by itself within a couple of minutes.

New to the editor? Start with the [video walkthrough and illustrated guide](editing-guide/index.html):
a 5½-minute recording of every task below. Download the repo, or open
`docs/editing-guide/index.html` in a browser, to watch it.

- [Getting access](#getting-access)
- [News](#news)
- [Events](#events)
- [Posters and images](#posters-and-images)
- [League rules](#league-rules)
- [Technical committees](#technical-committees)
- [Categories](#categories)
- [The menu and site settings](#the-menu-and-site-settings)
- [Posting by email](#posting-by-email)
- [Posting from Telegram](#posting-from-telegram)

## Getting access

You sign in with a **GitHub account** — free at [github.com](https://github.com/signup).
Send your GitHub username to FIRA HQ and ask for editor access to the website
repository. Once added, open `/admin`, choose **Sign in with GitHub**, and you
are in.

> Editor access covers every FIRA site in the repository, not just one
> country's, so please only change what you are responsible for.

If something on the site is wrong and you do not have access, open a
[*Content change* issue](../../../issues/new/choose) instead and someone with
access will make it.

## News

**News → New News entry.**

| Field | What to put |
|---|---|
| Title | A headline, in sentence case: "FIRA World Summit 2026: call for papers" |
| Date | The publication date. Entries are ordered by it. |
| Summary | One or two sentences. Shown on cards and in search results. |
| Cover image | A photo or the event poster — see [posters](#posters-and-images) |
| Cover description | What the image shows, for blind readers. Leave empty if purely decorative. |
| Categories | Files the entry under a category page. Pick all that apply. |
| Leagues | Lists the entry under "Related news" on those league pages |
| Body | The article. Headings, lists, links and images all work. |

Tick **Draft** to save without publishing.

## Events

**Events → New Event.** An event needs a title, a kind and a start date;
everything else is optional but makes the page better.

- **Kind** decides where it appears: *World cup* and *Summit* lead the front
  page when they are next; *Regional* events are listed separately.
- **Event website** and **Registration link**: if both exist, add both. The
  page shows *Register* until the event has finished.
- **Poster**: the event's own artwork. Shown in the hero, the events list and
  on phones. See [posters](#posters-and-images).
- **Host city photograph**: a wide, landscape photo of the city. It fills the
  background of the hero behind the title, so pick one without important
  detail in the bottom-left corner, where the text sits.

## Posters and images

The site shows posters **whole** — it never crops off the dates or the logos
at the bottom. It reads each image's shape when the site is built and lays the
page out to suit it:

| Image | On a news article | In a card or list |
|---|---|---|
| **Portrait poster** (A4, A3, Instagram story) | Beside the headline on a computer; full width, whole, under the headline on a phone | Whole, over a soft blurred copy of itself |
| **Square** (social media graphic) | Same as portrait | Same as portrait |
| **Landscape photo** | Full width under the headline | Fills the card |

So **any shape works**. To make it look its best:

- Upload at least **1000 pixels on the long side**. A small image is blurry on
  a phone, where it fills the screen.
- Upload **JPEG** for photos and posters, **PNG** only for graphics with flat
  colour or transparency, and keep files **under 1 MB** where you can.
- Use the **real poster**, not a screenshot of a social media post with
  borders around it — those borders will show.
- Always fill in the **description** field. For a poster, write the key facts
  the poster gives: "Poster: FIRA RoboWorld Cup 2026, Markham, Canada, 16–21
  July".
- Readers can tap a poster on an article or event page to open it full size,
  so text on it stays readable.

## League rules

Every league page has a **Rules** section at the top — it is the first thing
teams look for. Edit it at **Leagues → (the league) → Rules**, and choose one
of four types:

| Type | Use it when |
|---|---|
| **Not published yet** | There is no rulebook. The page falls back to the category's rules, then to the latest RoboWorld Cup rulebooks from AVIS Events. |
| **PDF rulebook** | You have a single PDF. Upload it; readers get a download card. |
| **Google Doc** | You keep one rulebook in Google Docs. Paste the link; share the document as *Anyone with the link can view*. |
| **Written here** | The league has several documents — one per event or division. |

### Several documents: *Written here*

Write **one document per bullet, each bullet a single link**. A line in
**bold** on its own starts a group. For example:

```markdown
The competition has two divisions. The general laws apply to both.

**General**

- [General laws](https://docs.google.com/document/d/…)
- [Organization laws](https://docs.google.com/document/d/…)

**HuroCup Kid**

- [Archery](https://docs.google.com/document/d/…)
- [Sprint](https://docs.google.com/document/d/…)
```

The page turns that into labelled groups of **document cards**, each saying
whether it is a Google Doc, a PDF or a web page, and how many documents there
are in total. On a phone, long groups go two to a row so the list stays short.
Any ordinary sentence (like the first line above) is kept and shown as text.

Tips:

- Name each link after the **document**, not "click here": "Archery",
  "General laws of the game".
- Put general documents in the first group, then one group per division.
- When a new edition's rules come out, **replace** the links rather than adding
  more — the page also lists each past edition's rulebook from AVIS Events
  automatically, under *At the RoboWorld Cup*.
- Check every Google Doc is shared publicly. A link that asks readers to
  request access is the most common complaint from teams.

### Category rules

A category (Challenge, Air, Sports, Youth) can also have rules, set the same
way under **Categories**. A league without its own shows its category's,
clearly labelled as coming from the category.

## Technical committees

Each league page shows its **technical committee** — the chair, co-chairs and
members who write its rules and referee it — and, below them, the category's
general chairs. The same people appear on the organization page.

Each person is one entry under **People**. To add someone to a league's
committee, **People → New Person** and fill in:

| Field | Value |
|---|---|
| Name | Their name as they want it shown |
| Role | **Chair**, **Co-chair** or **Technical committee** |
| Country | In English: "Canada", "South Korea". This shows their flag. |
| Body | **League committees** |
| Category | The league's category |
| League | Pick the league |
| Order | Lower numbers first, within the same role |
| Photo | Optional: a square headshot, at least 300×300. Without one, their initials are shown. |

The league page always lists the chair first, then co-chairs, then members,
whatever order they were added in. Someone who serves two leagues needs **one
entry per league** (an appointment, not a person) — copy the entry and change
the league.

When the committee changes, edit the role, or tick **Draft** on someone who
has stepped down, rather than deleting them: the history stays in the
repository.

## Categories

Each category names an **admin** (name, email, and optionally a Telegram user
id). The admin may post results and teams for any league in the category, from
Telegram as well as from `/admin`.

## The menu and site settings

**Site settings → Site and menu** holds the menu (three levels: sections, the
categories inside them, the leagues inside those), the footer links, social
media, contact lines and brand colours. Every menu link is checked on each
build, so a typo in an address will be caught before it goes live.

## Posting by email

Registered senders can post news by email, from any mail app, without opening
the editor. Ask FIRA HQ to register your address.

Send to **news@intake.firaworldcup.org** (the Iran committee:
**iran@intake.firaworldcup.org**):

- **Subject** → the headline
- **Body** → the article. Write normally; links work. Quoted replies and
  everything after a `-- ` signature line are left out.
- **Images** → the first is the cover, the rest are added at the end of the
  article (up to six). Posters are shown whole.

**File it** with tags in square brackets at the start of the subject — a
category, a league, or both:

```
[Sports] [HuroCup] Results from the 2026 RoboWorld Cup
[Challenge, Autonomous Cars] Call for teams
```

Two more tags:

- `[draft]` — saved but not published; finish it in `/admin`.
- `[review]` — sent to HQ to check before it goes live.

**You always get a reply**, usually within a minute: the link to the published
page, the editor link for a draft, or the review link — plus a note if a tag
was not recognised or an image was left out.

**To fix a mistake**, send the post again with **the same subject on the same
day**: it replaces the earlier version. Or use the editor link in the reply.

Some senders (league chairs and committee members, usually) are registered
for **review**: their posts always go to HQ first, and the reply says so.

Send an email with the subject **help** to get these instructions by reply.

## Posting from Telegram

Trusted people can also post news from Telegram. News published that way goes
live straight away; events, results and teams arrive as drafts for someone to
finish in `/admin`. Ask FIRA HQ to be added — see the
[Telegram bot guide](../workers/telegram-bot/README.md).
