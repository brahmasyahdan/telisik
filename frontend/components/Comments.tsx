'use client';
import { useEffect, useState, useContext } from 'react';
import { Spinner, addToast } from '@heroui/react';
import CommentItem from './CommentItem';
import RichTextEditor from './RichTextEditor';
import AsyncButton from '@/components/AsyncButton';
import { TokenContext } from '@/utils/TokenProvider';
import { fetchComments, createComment, updateComment, deleteComment, CommentableType } from '@/lib/api/comments';
import { logError } from '@/utils/errorHandler';
import type { CommentMessages, CommentType } from '@/types/comment';

type Props = {
  projectId: string;
  /** Segmen URL parent komentar, mis. `cases`. */
  commentableType: CommentableType;
  commentableId?: number;
  messages: CommentMessages;
};

function isBlank(html: string) {
  return html.replace(/<[^>]*>/g, '').trim() === '';
}

export default function Comments({ projectId, commentableType, commentableId, messages }: Props) {
  const context = useContext(TokenContext);
  const isSignedIn = context.isSignedIn();
  const [comments, setComments] = useState<CommentType[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function loadComments() {
      if (!commentableId || !isSignedIn) return;

      setIsLoading(true);
      try {
        setComments(await fetchComments(commentableType, commentableId));
      } catch (error: unknown) {
        logError('Error fetching comments', error);
      } finally {
        setIsLoading(false);
      }
    }

    loadComments();
  }, [commentableType, commentableId, isSignedIn]);

  const notify = (ok: boolean, description: string) =>
    addToast({ title: ok ? 'Success' : 'Error', color: ok ? 'success' : 'danger', description });

  const handleAddComment = async () => {
    if (isBlank(newComment) || !commentableId) return;

    setIsSubmitting(true);
    try {
      const comment = await createComment(commentableType, commentableId, newComment);
      setComments((prev) => [...prev, comment]);
      setNewComment('');
      notify(true, messages.commentAdded);
    } catch (error: unknown) {
      logError('Error adding comment', error);
      notify(false, messages.failedToAddComment);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (id: number) => {
    if (isBlank(editContent)) return;

    setIsSubmitting(true);
    try {
      const updated = await updateComment(id, editContent);
      setComments((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setEditingId(null);
      setEditContent('');
      notify(true, messages.commentUpdated);
    } catch (error: unknown) {
      logError('Error updating comment', error);
      notify(false, messages.failedToUpdateComment);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (id: number) => {
    setIsSubmitting(true);
    try {
      await deleteComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
      notify(true, messages.commentDeleted);
    } catch (error: unknown) {
      logError('Error deleting comment', error);
      notify(false, messages.failedToDeleteComment);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!commentableId) {
    return (
      <div className="text-default-500 text-sm">
        <p>{messages.notIncludedInRun}</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const canComment = context.isProjectReporter(Number(projectId));

  return (
    <div className="h-full flex flex-col justify-between">
      {comments.length === 0 ? (
        <div className="text-center text-default-400 py-8">
          <p>{messages.noComments}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              isEditing={editingId === comment.id}
              editContent={editContent}
              isSubmitting={isSubmitting}
              messages={messages}
              onEditContentChange={setEditContent}
              onStartEdit={() => {
                setEditingId(comment.id);
                setEditContent(comment.body);
              }}
              onCancelEdit={() => {
                setEditingId(null);
                setEditContent('');
              }}
              onSave={() => handleSaveEdit(comment.id)}
              onDelete={() => handleDeleteComment(comment.id)}
            />
          ))}
        </div>
      )}

      {canComment && (
        <div className="mt-6">
          <RichTextEditor
            value={newComment}
            onChange={setNewComment}
            placeholder={messages.placeholder}
            isDisabled={isSubmitting}
            aria-label={messages.addComment}
          />
          <AsyncButton
            color="primary"
            size="sm"
            className="mt-2"
            onPress={handleAddComment}
            isLoading={isSubmitting}
            isDisabled={isBlank(newComment)}
          >
            {messages.addComment}
          </AsyncButton>
        </div>
      )}
    </div>
  );
}
