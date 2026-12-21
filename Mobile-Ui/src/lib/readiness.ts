import type { Draft } from '@/types/models';

export interface ReadinessItem {
  id: string;
  label: string;
  done: boolean;
}

export function getReadiness(draft: Draft): ReadinessItem[] {
  const unresolvedCredits = draft.members.filter(
    (member) => member.role !== 'owner' && (member.creditStatus ? member.creditStatus === 'pending' : !member.creditAccepted),
  );

  return [
    { id: 'title', label: 'Title added', done: draft.title.trim().length > 2 },
    { id: 'abstract', label: 'Abstract added', done: draft.abstract.trim().length > 20 },
    { id: 'pdf', label: 'Main PDF attached', done: Boolean(draft.mainPdf) },
    { id: 'tag', label: 'At least one tag added', done: draft.tags.length > 0 },
    { id: 'author', label: 'Author confirmation', done: draft.authorConfirmed },
    {
      id: 'credits',
      label: 'Contributor credits resolved',
      done: unresolvedCredits.length === 0,
    },
  ];
}

export function isReadyToPublish(draft: Draft): boolean {
  return getReadiness(draft).every((item) => item.done);
}

export function missingReadiness(draft: Draft): string[] {
  return getReadiness(draft)
    .filter((item) => !item.done)
    .map((item) => item.label);
}
