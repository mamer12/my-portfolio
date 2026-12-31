import { articles } from "@/lib/articles";
import { ArticlePage } from "./article";

const FORK = `resume: target.sessionId,
forkSession: true,
persistSession: false,
tools: [],
permissionMode: 'dontAsk',`;

const START = `git clone ${articles.devFactory.repo}
cd dev-factory
pnpm install
pnpm start`;

export function DevFactoryArticle() {
  return (
    <ArticlePage article={articles.devFactory}>
      <p>I run several AI coding agents at once, across many projects. Starting them is easy. The hard question comes later: <strong>who is working, who is done, and who is waiting for me?</strong></p>
      <p>So I built <a href={articles.devFactory.repo}>Dev Factory</a>. It shows the agents on your computer as people in a 3D town. Every project is a building or a floor. One look tells you who is busy, who has finished and who needs you.</p>
      <p>The town is what people notice first. These four decisions are what make it useful.</p>

      <h2>1. An agent that goes quiet may not be finished</h2>
      <p>An early version made a mistake that is easy to make. Codex and OpenCode agents that stopped writing counted as done.</p>
      <p>But agents go quiet for many reasons. They finish. They crash. They hit a limit. They wait for a helper. If a dashboard calls all of that “finished”, you stop checking work that never got done.</p>
      <p>Now an agent is only finished when its records say so. If they don’t, the session is marked as unsure and shown as quiet. It leaves no parcel in Deliveries, the place where finished work waits for my review. The rule sits in the code as one comment:</p>
      <blockquote><p>It went silent, and its records do not say whether the job is done. Then nobody may call it finished.</p></blockquote>
      <p><strong>The lesson:</strong> give “I don’t know” its own state. Without one, your system will guess, and it will usually guess the good news.</p>

      <h2>2. Sort by who needs you, not by project</h2>
      <p>The first list was grouped by project. It looked tidy and it failed: with 30 projects, the one agent waiting for an answer could be far down the page.</p>
      <p>The list now follows attention:</p>
      <ol>
        <li>Needs you</li>
        <li>At work</li>
        <li>Waiting for a helper</li>
        <li>Finished today</li>
        <li>Quiet today</li>
      </ol>
      <p>Whoever has waited longest comes first. Grouping by project is still one click away.</p>
      <p>A dashboard also fails when nobody opens it. So when an agent needs a yes, a small card appears wherever you are in the town.</p>

      <h2>3. Asking a question must not disturb the work</h2>
      <p>I wanted to click on an agent and ask, “Why did you choose this?” Typing into its running session would have changed the very work I was asking about.</p>
      <p>Dev Factory asks a copy instead. With the Claude Agent SDK, it resumes the session as a fork:</p>
      <pre tabIndex={0} aria-label="Options for the copy of a session"><code>{FORK}</code></pre>
      <p>The copy knows the conversation, but it has no tools, so it can explain and cannot change anything. The original never knows it was asked.</p>

      <h2>4. A spending limit has to survive a restart</h2>
      <p>Routines let agents work at set times, each with its own limit. An early version had a gap: what a chat had used was not kept with the chat, so stopping or restarting could lift the limit.</p>
      <p>Now the amount is stored with the chat, and Stop also ends helpers, background commands and messages still waiting to be sent.</p>
      <p><strong>The lesson:</strong> test a limit by stopping and starting, not only by reaching it.</p>

      <h2>Private by design</h2>
      <p>Dev Factory runs on your computer, and the app itself sends nothing anywhere. A question goes to Claude only when you ask one, through your own account. It reads session logs, folder names and git titles to show what is happening. It leaves prompts, commands and file contents out of the picture.</p>

      <h2>What it does not do yet</h2>
      <ul>
        <li>Routines run only while the app is open.</li>
        <li>Claude Code works fully. OpenCode works in chats. Codex agents are shown, but you talk to them in their own app.</li>
      </ul>

      <h2>Try it</h2>
      <p>You need Node 20.19 or newer and pnpm.</p>
      <pre tabIndex={0} aria-label="Commands to start Dev Factory"><code>{START}</code></pre>
      <p>Then open <code>http://127.0.0.1:4880</code>.</p>
      <p>I built it with Claude Code, one of the agents it now watches. If you run agents too, I would like to know: <a href="/#contact">how do you find out that one of them is stuck?</a></p>
    </ArticlePage>
  );
}
