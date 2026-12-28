# Ralph EQ

A real-time equalizer for Windows: music files, microphones and everything the computer plays.

- `bun install`, then `bun run dev` to run it
- `bun run package` builds the installer into `release/`
- **Computer sound** mutes the default Windows output and plays the equalized sound on the device
  chosen in "Listen on", so it needs two outputs (for example speakers and headphones)
- Closing the window while sound is playing keeps Ralph running in the tray, near the clock
- **Updates**: raise `version` in `package.json`, commit, then push a matching tag (`v0.3.0`). GitHub builds
  a draft release; installed copies update after it is published. This needs a public repository
- Headphone corrections come from [AutoEq](https://github.com/jaakkopasanen/AutoEq) (MIT licence) and
  are downloaded only when that window is opened

The rest of this file describes the Ralph method used to build it.

# Simple Web Project with Ralph Methodology & OpenCode

A step-by-step guide to creating a web project using the Ralph Wiggum autonomous AI development methodology with OpenCode CLI.

> Based on [Matt Pocock's 11 Tips For AI Coding With Ralph Wiggum](https://www.aihero.dev/tips-for-ai-coding-with-ralph-wiggum)

## 🎯 What is Ralph?

Ralph is a simple but powerful technique that runs AI coding agents in autonomous loops. Instead of manually prompting for each task, you define the scope once and let the AI work through your backlog systematically.

**The key improvement**: The agent chooses the task, not you. You define the end state. Ralph gets there.

## 🚀 Quick Start

### Prerequisites

- OpenCode CLI installed (or Claude Code)
- Git initialized repository
- Node.js (for web projects)
- Docker (recommended for sandboxed execution)

### 1. Project Setup

```bash
mkdir my-ralph-web-project
cd my-ralph-web-project
git init
npm init -y
```

### 2. Create Ralph Loop Structure

Create the essential files for Ralph methodology:

```
project-root/
├── ralph.sh             # Ralph loop script
├── prd.json             # Structured task definitions
├── progress.txt         # Progress tracking
└── AGENTS.md            # Quality gate commands
```

### 3. The Ralph Loop Script

Create `ralph.sh`:

```bash
#!/bin/bash
# Ralph Loop for autonomous development
# Usage: ./ralph.sh <iterations>
set -e

if [ -z "$1" ]; then
    echo "Usage: $0 <iterations>"
    exit 1
fi

echo "🤖 Ralph is starting development loop..."

for ((i=1; i<=$1; i++)); do
    echo "=== Iteration $i ==="

    # Run Claude/OpenCode with the Ralph prompt
    result=$(opencode -p \
        "@prd.json @progress.txt \
        1. Decide which task to work on next. \
           This should be the one YOU decide has the highest priority, \
           not necessarily the first in the list. \
        2. Check any feedback loops, such as types and tests. \
        3. Append your progress to the progress.txt file. \
        4. Make a git commit of that feature. \
        ONLY WORK ON A SINGLE FEATURE. \
        If, while implementing the feature, you notice that all work \
        is complete, output <promise>COMPLETE</promise>. \
        ")

    echo "$result"

    # Check for completion signal
    if [[ "$result" == *"<promise>COMPLETE</promise>"* ]]; then
        echo "✅ PRD complete, exiting."
        exit 0
    fi
done
```

Make it executable:

```bash
chmod +x ralph.sh
```

## 📋 Defining Your Project (PRD Format)

The recommended approach from [Anthropic's research on long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) is to structure PRD items as JSON with a `passes` field.

### prd.json

```json
[
  {
    "category": "setup",
    "description": "Basic HTML structure with semantic tags",
    "steps": [
      "Create index.html with proper DOCTYPE",
      "Add semantic tags (header, main, footer, nav)",
      "Include meta viewport for responsiveness"
    ],
    "passes": false
  },
  {
    "category": "styling",
    "description": "CSS reset and base styles",
    "steps": [
      "Create main.css with CSS reset",
      "Define CSS custom properties for colors",
      "Add base typography styles"
    ],
    "passes": false
  },
  {
    "category": "functional",
    "description": "Responsive navigation header",
    "steps": [
      "Create navigation component with links",
      "Implement mobile hamburger menu",
      "Test responsive breakpoints"
    ],
    "passes": false
  },
  {
    "category": "functional",
    "description": "Hero section with call-to-action",
    "steps": [
      "Add hero section with heading and subtext",
      "Create CTA button with hover state",
      "Verify layout on mobile and desktop"
    ],
    "passes": false
  },
  {
    "category": "layout",
    "description": "Responsive grid layout system",
    "steps": [
      "Implement CSS Grid utilities",
      "Create 2 and 3 column grid variants",
      "Test responsive collapse on mobile"
    ],
    "passes": false
  },
  {
    "category": "functional",
    "description": "Footer with contact information",
    "steps": [
      "Add footer component",
      "Include copyright and links",
      "Ensure proper accessibility labels"
    ],
    "passes": false
  },
  {
    "category": "enhancement",
    "description": "Dark mode toggle",
    "steps": [
      "Add theme toggle button",
      "Implement CSS dark mode variables",
      "Persist theme preference in localStorage"
    ],
    "passes": false
  },
  {
    "category": "quality",
    "description": "Accessibility compliance",
    "steps": [
      "Run pa11y accessibility audit",
      "Fix any WCAG 2.1 AA violations",
      "Verify keyboard navigation"
    ],
    "passes": false
  }
]
```

Ralph marks `passes` to `true` when complete. The PRD becomes both scope definition and progress tracker - **a living TODO list** rather than a waterfall document.

**Key benefit**: You can adjust while Ralph is running:

- Already implemented but wrong? Set `passes` back to `false`, add notes, rerun.
- Missing a feature? Add a new PRD item even mid-loop.

### AGENTS.md (Quality Gates)

````markdown
# Quality Gates and Commands

## Feedback Loops

Before committing, run ALL feedback loops:

1. TypeScript: `npm run typecheck` (must pass with no errors)
2. Tests: `npm run test` (must pass)
3. Lint: `npm run lint` (must pass)

**Do NOT commit if any feedback loop fails. Fix issues first.**

## Validation Commands

```bash
# TypeScript check
npm run typecheck

# Run tests
npm run test

# Lint check
npm run lint

# HTML Validation (if applicable)
npx html-validate src/**/*.html --formatter text

# CSS Linting
npx stylelint src/**/*.css --formatter compact

# Accessibility Testing
npx pa11y http://localhost:3000
```
````

## Quality Criteria

- ✅ TypeScript compiles with no errors
- ✅ All tests pass
- ✅ Linting passes
- ✅ HTML validates without errors
- ✅ CSS passes stylelint rules
- ✅ Accessibility score > 90
- ✅ Responsive on mobile/tablet/desktop

The best setup blocks commits unless everything passes. Ralph can't declare victory if the tests are red.

````

### progress.txt (Progress Tracking)

A progress file short-circuits exploration. Ralph reads it, sees what's done, and jumps straight into the next task.

**What goes in progress.txt:**
- Tasks completed in this session
- Decisions made and why
- Blockers encountered
- Files changed

```text
# Progress Log

## Session: 2026-01-24

### Completed: Basic HTML structure
- PRD item: "Basic HTML structure with semantic tags"
- Created index.html with DOCTYPE, semantic tags
- Added responsive meta viewport
- Files: index.html

### Completed: CSS reset and base styles
- PRD item: "CSS reset and base styles"
- Created main.css with reset, custom properties
- Added Inter font from Google Fonts
- Decision: Used CSS Grid over Flexbox for main layout
- Files: main.css, index.html (linked stylesheet)

### Current: Working on navigation
- PRD item: "Responsive navigation header"
- Blocker: Need to finalize menu items list

---
Note: Delete progress.txt when sprint is complete.
It's session-specific, not permanent documentation.
````

**Add progress tracking to your Ralph prompt:**

```
After completing each task, append to progress.txt:
- Task completed and PRD item reference
- Key decisions made and reasoning
- Files changed
- Any blockers or notes for next iteration
Keep entries concise. Sacrifice grammar for the sake of concision.
This file helps future iterations skip exploration.
```

## 🎯 Sample Web Project Tasks

### Task 1: Basic HTML Structure

**What Ralph will implement:**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="Modern responsive web application" />
    <title>My Web App</title>
    <link rel="stylesheet" href="src/styles/main.css" />
  </head>
  <body>
    <header class="header">
      <nav class="navigation">
        <div class="nav-brand">
          <h1>WebApp</h1>
        </div>
        <ul class="nav-menu">
          <li><a href="#home">Home</a></li>
          <li><a href="#about">About</a></li>
          <li><a href="#contact">Contact</a></li>
        </ul>
      </nav>
    </header>

    <main>
      <section class="hero">
        <h2>Welcome to Our Platform</h2>
        <p>Building modern web experiences</p>
        <button class="cta-button">Get Started</button>
      </section>
    </main>

    <footer class="footer">
      <p>&copy; 2026 WebApp. All rights reserved.</p>
    </footer>
  </body>
</html>
```

### Task 2: CSS Foundation

**What Ralph will implement:**

```css
/* src/styles/main.css */

/* CSS Reset */
*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

/* CSS Variables */
:root {
  --primary-color: #3b82f6;
  --text-dark: #1f2937;
  --text-light: #6b7280;
  --bg-light: #f9fafb;
  --border-color: #e5e7eb;
  --max-width: 1200px;
}

/* Base Styles */
body {
  font-family:
    -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  line-height: 1.6;
  color: var(--text-dark);
  background-color: var(--bg-light);
}

/* Layout Utilities */
.container {
  max-width: var(--max-width);
  margin: 0 auto;
  padding: 0 1rem;
}

/* Responsive Grid */
.grid {
  display: grid;
  gap: 2rem;
}

.grid--2 {
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
}

.grid--3 {
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
}

/* Responsive Navigation */
.navigation {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 0;
}

.nav-menu {
  display: flex;
  list-style: none;
  gap: 2rem;
}

/* Hero Section */
.hero {
  text-align: center;
  padding: 4rem 1rem;
}

.cta-button {
  background: var(--primary-color);
  color: white;
  border: none;
  padding: 0.75rem 1.5rem;
  border-radius: 0.5rem;
  font-size: 1rem;
  cursor: pointer;
  transition: background-color 0.2s;
}

.cta-button:hover {
  background-color: #2563eb;
}

/* Mobile Responsive */
@media (max-width: 768px) {
  .navigation {
    flex-direction: column;
    gap: 1rem;
  }

  .nav-menu {
    flex-direction: column;
    text-align: center;
    gap: 1rem;
  }

  .hero {
    padding: 2rem 1rem;
  }
}
```

## 🔄 Running Ralph

There are two ways to run Ralph:

### HITL Mode (Human-in-the-Loop)

For HITL Ralph, run a single iteration and watch everything it does:

```bash
# Run single iteration for learning/debugging
./ralph.sh 1
```

HITL Ralph resembles **pair programming**. You and the AI work together, reviewing code as it's created. You can steer, contribute, and share project understanding in real-time.

**This is the best way to learn Ralph.** You'll understand what it does, refine your prompt, and build confidence before going hands-off.

### AFK Mode (Away From Keyboard)

Once your prompt is solid, AFK Ralph unlocks real leverage:

```bash
# Start Ralph with iteration limit
./ralph.sh 10    # For small tasks
./ralph.sh 30    # For larger tasks
```

**Always cap your iterations.** Infinite loops are dangerous with stochastic systems.

### Monitor Progress

```bash
# Watch the progress file
tail -f progress.txt

# Check git commits
git log --oneline

# Run manual quality check
npm run typecheck && npm run test && npm run lint
```

### Progression

1. **Start with HITL** to learn and refine your prompt
2. **Go AFK** once you trust your prompt
3. **Review the commits** when you return

## 🛡️ Safety Best Practices

### 1. Use Docker for Isolation

Run Ralph in a sandboxed Docker container:

```bash
# Run with docker sandbox
docker run --rm -it \
  -v $(pwd):/app \
  -w /app \
  node:18-alpine \
  ./ralph.sh 10
```

### 2. Set Iteration Limits

Never run infinite loops. I typically use:

- **5-10 iterations** for small tasks
- **30-50 iterations** for larger features

```bash
# ralph.sh already enforces this with the $1 parameter
./ralph.sh 10  # 10 iterations max
```

### 3. Git Branch Protection

```bash
# Work in feature branch
git checkout -b ralph-development
./ralph.sh 10

# Review before merging
git checkout main
git diff ralph-development
git merge ralph-development --no-ff
```

## 📊 Tips for Success

### Start Small

- Begin with 3-5 clearly defined tasks
- Use specific, actionable requirements
- Test the loop with a simple project first

### Quality Gates

- Set up automated testing early
- Use TypeScript for type safety
- Implement CI/CD checks

### Progress Tracking

- Break large features into small tasks
- Update progress.txt after each completion
- Review commits regularly
- Delete progress.txt when sprint is complete

### Cost Management

- Monitor OpenCode usage
- Set iteration limits
- Use smaller models for simple tasks

## 🎁 Example Complete Workflow

```bash
# 1. Setup project
mkdir my-website && cd my-website
git init
npm init -y

# 2. Create Ralph structure
# Create: ralph.sh, prd.json, progress.txt, AGENTS.md

# 3. Define your specific requirements
# Edit prd.json with your actual tasks using the JSON format

# 4. Start autonomous development (HITL first)
./ralph.sh 1  # Single iteration to test

# 5. Once confident, go AFK
./ralph.sh 10

# 6. Review results
git log --oneline
npm run test
```

## 🔧 Common Issues & Solutions

### Loop Gets Stuck

```bash
# Add timeout to ralph.sh
timeout 300 ./ralph.sh 10  # 5 minute limit
```

### Quality Checks Fail

```bash
# Add retry logic in ralph.sh
for retry in {1..3}; do
    npm run typecheck && npm run test && break
    echo "Validation failed, retrying ($retry/3)"
    sleep 5
done
```

### Git Conflicts

```bash
# Auto-stash changes in ralph.sh
git stash push -m "ralph-autosave-$(date +%s)"
```

## 📚 Resources

- [Original Ralph Methodology](https://ghuntley.com/ralph/)
- [Matt Pocock's Ralph Guide](https://www.aihero.dev/tips-for-ai-coding-with-ralph-wiggum)
- [OpenCode Documentation](https://opencode.ai/docs)
- [Web Development Best Practices](https://developer.mozilla.org/en-US/docs/Learn)

## 🤝 Contributing

This README follows the Ralph methodology principles. Feel free to submit issues and enhancement requests!

---

**Remember**: Ralph works best with clear requirements, strong feedback loops, and iterative improvement. Start small, validate often, and let the AI handle the implementation while you focus on direction and quality.
