/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Shared by the server's validation and the textareas' maxLength.
export const MAX_FREE_TEXT = 1000;
export const MAX_SHORT_TEXT = 200;
// Follow-up questions allowed after the first Q&A answer.
export const MAX_FOLLOWUPS = 5;
// Per earlier answer sent back with a follow-up. The longest saved Q&A answers were about 2,900 characters.
// A full history at these limits must stay under express.json()'s 100kb.
export const MAX_ANSWER_TEXT = 5000;
