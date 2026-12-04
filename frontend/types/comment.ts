import type { ApiComment } from './api';

type CommentType = ApiComment;

type CommentMessages = {
  comments: string;
  noComments: string;
  addComment: string;
  save: string;
  cancel: string;
  placeholder: string;
  notIncludedInRun: string;
  commentAdded: string;
  failedToAddComment: string;
  commentUpdated: string;
  failedToUpdateComment: string;
  commentDeleted: string;
  failedToDeleteComment: string;
};

export type { CommentType, CommentMessages };
