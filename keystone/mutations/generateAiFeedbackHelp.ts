import { randomUUID } from "crypto";

import { permissions } from "../access";
import {
  generateFeedbackText,
  readFeedbackModelConfig,
} from "../lib/aiFeedbackModel";

const {
  PROPOSAL_CONTEXT_QUERY,
  buildFeedbackPrompt,
  buildFeedbackHelp,
  countCards,
} = require("../lib/aiFeedbackHelp");

type AiFeedbackHelpInput = {
  proposalId: string;
  questionNumber: string;
  questionName?: string | null;
  currentTextContent?: string | null;
};

// Admin-only while the helper is being tried out.
function canGenerateAiFeedback(session: any) {
  return (
    permissions.canManageUsers({ session }) ||
    permissions.canAccessAdminUI({ session })
  );
}

// Writes feedback help for one review question of a proposal and records the
// request and its result as an AiThread. A model writes it when one is
// configured (lib/aiFeedbackModel.ts); without one, or when the call fails,
// the reviewer gets the fixed template and the thread says why.
export default async function generateAiFeedbackHelp(
  _root: unknown,
  { input }: { input: AiFeedbackHelpInput },
  context: any
) {
  const session = context.session;
  if (!session?.itemId) {
    throw new Error("You must be logged in to generate AI feedback help.");
  }
  if (!canGenerateAiFeedback(session)) {
    throw new Error("You do not have permission to generate AI feedback help.");
  }

  const proposalId = input?.proposalId;
  const questionNumber = input?.questionNumber;
  if (!proposalId || !questionNumber) {
    throw new Error("proposalId and questionNumber are required.");
  }

  // Read as the signed-in admin, so the helper sees what they can see.
  const proposal = await context.query.ProposalBoard.findOne({
    where: { id: proposalId },
    query: PROPOSAL_CONTEXT_QUERY,
  });
  if (!proposal?.id) {
    throw new Error("Proposal not found.");
  }

  const request = {
    proposalId,
    questionNumber,
    questionName: input.questionName || "",
    currentTextContent: input.currentTextContent || "",
  };

  let status = "complete";
  let error: string | null = null;
  let result: { textDisplay: string; buttonsArray: any[] };
  let metadata: Record<string, unknown>;
  try {
    const config = readFeedbackModelConfig();
    if (!config) {
      ({ result, metadata } = buildFeedbackHelp(request, proposal));
    } else {
      const prompt = buildFeedbackPrompt(
        { ...request, questionText: request.questionName },
        proposal
      );
      const started = Date.now();
      const { text, model } = await generateFeedbackText(config, prompt);
      result = { textDisplay: text, buttonsArray: [] };
      metadata = {
        provider: config.provider,
        model,
        durationMs: Date.now() - started,
        contextCardCount: countCards(proposal),
        proposalTruncated: prompt.truncated,
      };
    }
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
    console.error("generateAiFeedbackHelp: model call failed:", error);
    status = "fallback";
    ({ result, metadata } = buildFeedbackHelp(request, proposal));
  }

  const threadId = randomUUID();
  await context.db.AiThread.createOne({
    data: {
      threadId,
      assistantId: "feedback_helper",
      proposal: { connect: { id: proposalId } },
      questionNumber,
      questionName: request.questionName,
      status,
      request,
      result: { ...result, metadata },
      // A non-nullable text field: leave it at its "" default on success.
      ...(error ? { error } : {}),
      profile: { connect: { id: session.itemId } },
      updatedAt: new Date().toISOString(),
    },
  });

  return { threadId, status, result };
}
