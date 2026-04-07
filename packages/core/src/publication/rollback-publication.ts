type PublishedRevision = {
  id: string;
  publishedAt: string;
};

export function selectRollbackRevision(
  revisions: PublishedRevision[],
  currentRevisionId: string
) {
  const sorted = [...revisions].sort((left, right) =>
    left.publishedAt.localeCompare(right.publishedAt)
  );

  const currentIndex = sorted.findIndex(
    (revision) => revision.id === currentRevisionId
  );

  if (currentIndex <= 0) {
    return null;
  }

  return sorted[currentIndex - 1]?.id ?? null;
}
