export type PublicationState =
  | "draft"
  | "in_review"
  | "approved"
  | "published"
  | "archived";
export type PublicationAction =
  | "submit_review"
  | "approve"
  | "reject"
  | "publish"
  | "archive"
  | "restore";

const stateTransitions: Record<
  PublicationState,
  Partial<Record<PublicationAction, PublicationState>>
> = {
  draft: {
    submit_review: "in_review"
  },
  in_review: {
    approve: "approved",
    reject: "draft"
  },
  approved: {
    publish: "published"
  },
  published: {
    archive: "archived"
  },
  archived: {
    restore: "draft"
  }
};

export function transitionPublicationState(input: {
  currentState: PublicationState;
  action: PublicationAction;
}) {
  const nextState = stateTransitions[input.currentState][input.action];

  if (!nextState) {
    throw new Error(
      `Cannot apply action ${input.action} to state ${input.currentState}`
    );
  }

  return nextState;
}
