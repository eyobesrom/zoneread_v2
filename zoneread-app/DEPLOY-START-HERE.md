# Deploy ZoneRead — Start Here

This app is **deploy-ready**. The two things that usually break a deploy are already handled
for you (the Node version is pinned to 22, and the build passes clean). You need one thing from
Anthropic and about ten minutes of clicking. No coding.

---

## What you need first (5 min)

1. **An Anthropic API key.** Go to console.anthropic.com → API Keys → Create Key. Copy it
   somewhere safe. Add a little billing credit while you're there — this is what powers the
   scanner.
2. **A free GitHub account** — github.com — and **GitHub Desktop** — desktop.github.com.
   (GitHub Desktop is a click-based app. You will not touch a command line.)

That's it. You do NOT need a paid Vercel plan, a database, or Stripe — this runs in demo mode:
a real, working scanner with no login wall and no payments.

---

## Deploy (about 10 min of clicks)

1. **Unzip this folder** somewhere you'll find it.

2. **Put it on GitHub.** Open GitHub Desktop → *File → Add Local Repository* → choose this
   folder → *Publish repository* (Private is fine). That uploads the code.

3. **Import to Vercel.** Go to vercel.com, *Sign up with GitHub* → *Add New → Project* →
   find this repo → *Import*. Vercel auto-detects everything — don't change the build settings.

4. **Add your key.** On that same import screen, open **Environment Variables** and add:
   - **Name:** `ANTHROPIC_API_KEY`
   - **Value:** *(paste your key)*
   - **Environment:** Production
   - Leave the name exactly as written — no `NEXT_PUBLIC_` in front of it.

5. **Click Deploy.** Wait ~2 minutes. You'll get a live URL like `zoneread-xxxx.vercel.app`.

6. **Test it.** Open the URL → go to the scanner → paste or upload a real contract. If you get a
   real read back, you're done and live.

---

## If something goes wrong (it probably won't)

- **The scanner says it can't reach the service:** your key wasn't picked up. In Vercel go to
  *Deployments → newest → Redeploy*. Vercel doesn't auto-apply a key you added after the first
  build.
- **The build fails on a step called `scan-test`:** the Node version didn't take. In Vercel go to
  *Settings → General → Node.js Version* → set **22.x** → redeploy. (This is already pinned in the
  project, so this is just a backup.)
- **Anything else:** the build log names the exact step that failed — it's readable.

---

## Optional, later

- **Use your domain:** Vercel → project → *Settings → Domains* → add `getzoneread.com`, then enter
  the DNS records it shows you at your registrar. SSL is automatic.
- **Newer model:** the scanner runs on `claude-sonnet-4-6` by default, which works fine. To try the
  newer `claude-sonnet-5`, add a second environment variable `ANTHROPIC_MODEL` = `claude-sonnet-5`
  and redeploy. Optional — don't bother for launch.

---

**Reminder:** this deployed app is your *reading* surface — the working scanner you drive for the
Founding 25. Your polished marketing website is a separate file. Keep them as two projects.
