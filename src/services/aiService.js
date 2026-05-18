const config = require('../config');
const ApiError = require('../utils/ApiError');

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

const callOpenAI = async (messages, { temperature = 0.7, maxTokens = 400 } = {}) => {
  if (!config.ai.enabled) {
    throw ApiError.badRequest('AI features are not configured. Set OPENAI_API_KEY to enable.');
  }

  const res = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.ai.apiKey}`,
    },
    body: JSON.stringify({
      model: config.ai.model,
      temperature,
      max_tokens: maxTokens,
      messages,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new ApiError(res.status, `AI provider error: ${text || res.statusText}`);
  }

  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content?.trim();
  if (!content) throw ApiError.internal('AI provider returned an empty response');
  return content;
};

const generateTaskDescription = async ({ title, notes }) => {
  const messages = [
    {
      role: 'system',
      content:
        'You are an assistant that writes concise, actionable task descriptions for a task tracking app. ' +
        'Return 2-5 sentences in plain text. Do not include markdown formatting.',
    },
    {
      role: 'user',
      content: `Title: ${title}\nNotes: ${notes || '(none)'}\n\nWrite a clear task description.`,
    },
  ];
  return callOpenAI(messages, { temperature: 0.6, maxTokens: 300 });
};

const summarizeTask = async ({ title, description, comments = [] }) => {
  const commentText = comments
    .slice(0, 30)
    .map((c, i) => `${i + 1}. ${c.author || 'User'}: ${c.content}`)
    .join('\n');

  const messages = [
    {
      role: 'system',
      content:
        'You summarize task threads for busy team members. Return a short bullet summary ' +
        '(3-6 bullets) capturing status, key decisions, and next steps. Plain text only.',
    },
    {
      role: 'user',
      content:
        `Task title: ${title}\n` +
        `Task description: ${description || '(none)'}\n\n` +
        `Comments:\n${commentText || '(none)'}\n\nProvide a summary.`,
    },
  ];
  return callOpenAI(messages, { temperature: 0.4, maxTokens: 400 });
};

module.exports = { generateTaskDescription, summarizeTask };
