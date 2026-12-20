import { blank, slugify } from '@/lib/journal'
const notes = [
  [
    'From a Hackathon Idea to Marundhu Match',
    'Hackathons',
    'Start with a medicine name. What information would a person need before trusting a match?',
    'The input',
    'A name alone can leave the strength, form and active ingredient ambiguous. Sketch the search result with those fields separated.',
    'Open questions',
    'Which source verifies each field? Where should an uncertain match stop and ask for professional review?',
  ],
  [
    'Building Neon Air Draw with MediaPipe and WebGL',
    'Engineering',
    'A sketch begins with a stream of points. Turning those points into a stroke takes a few deliberate choices.',
    'From landmarks to a line',
    'Convert normalized hand coordinates into the drawing surface coordinate system. Mirror the horizontal axis only when the camera preview is mirrored.',
    'When to lift the pen',
    'A lost hand should end the stroke. Connecting the last known point to a new detection can draw a line across the entire canvas.',
  ],
  [
    'What My First Internship Taught Me',
    'Experiences',
    'A draft for reflecting on the distance between finishing a task and handing it over.',
    'The assignment',
    'Describe one real task, the question it raised and the person who helped clarify it. Leave out confidential details.',
    'The habit',
    'Choose a practice that stuck. Show a small before and after example from your own work.',
  ],
  [
    'Engineering My Personal Portfolio',
    'Build Logs',
    'What happens between a dashboard edit and the next visit to a project page?',
    'Separating the concerns',
    'The App Router can assemble the page on the server. A small client component handles the filter so a reader can explore without waiting for another request.',
    'A useful failure case',
    'Disconnect the data source locally. The project list should still have something meaningful to show, and a failed write should tell the editor what happened.',
  ],
  [
    'Building Cyberbug for Smart India Hackathon',
    'Hackathons',
    'A working outline for the Cyberbug project story.',
    'The brief',
    'Summarize the original problem statement in one sentence. Compare it with the smallest demonstration that can explain the idea.',
    'The demonstration',
    'Choose one interaction. Document the inputs, the expected result and what remains uncertain. Add event photographs only with permission.',
  ],
  [
    'Why I Built an MCP Server Suite',
    'Engineering',
    'A tool description is part of the interface. Its wording changes how easily a caller can choose the right operation.',
    'One responsibility',
    'Separate a read operation from a change. Name required inputs explicitly and describe the shape of the result.',
    'Failure as feedback',
    'Compare a generic error with a message that identifies the missing field. Keep private values out of both messages.',
  ],
]
export function samples(category: string[]) {
  return notes.map(([title, c, excerpt, h, p, h2, p2]) => ({
    post: {
      ...blank(),
      title,
      slug: slugify(title),
      excerpt,
      categories: category.includes(c) ? [c] : [],
    },
    content: {
      type: 'doc',
      content: [excerpt, h, p, h2, p2].map((text, i) => ({
        type: i % 2 ? 'heading' : 'paragraph',
        ...(i % 2 ? { attrs: { level: 2 } } : {}),
        content: [{ type: 'text', text }],
      })),
    },
  }))
}
