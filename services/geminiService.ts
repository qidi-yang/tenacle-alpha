/// <reference types="vite/client" />
import { GoogleGenAI } from '@google/genai';
import { Tweet } from '../types';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;

let ai: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!ai) {
    if (!API_KEY) throw new Error('VITE_GEMINI_API_KEY is not set');
    ai = new GoogleGenAI({ apiKey: API_KEY });
  }
  return ai;
}

function formatTweetDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

export async function summarizeTweets(tweets: Tweet[], name: string): Promise<string> {
  const tweetsText = tweets
    .map((t, i) => {
      const prefix = t.isRetweet ? '↩ RT: ' : '';
      return `${i + 1}. [${formatTweetDate(t.date)}] ${prefix}${t.text}`;
    })
    .join('\n\n');

  const prompt = `You are summarizing recent X (Twitter) posts for a biotech/AI research network visualization.

Person: ${name}

Recent posts:
${tweetsText}

Write a concise 2-3 sentence summary of what ${name} has been posting about recently. Focus on their main topics and interests. Be specific and factual. Do not add filler phrases.`;

  const response = await getClient().models.generateContent({
    model: 'gemini-2.0-flash',
    contents: prompt,
  });

  return response.text?.trim() ?? 'No summary available.';
}
