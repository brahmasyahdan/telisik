import { Card, CardBody } from '@heroui/react';
import { Trash2, Edit2 } from 'lucide-react';
import UserAvatar from './UserAvatar';
import RichTextEditor from './RichTextEditor';
import RichTextView from './RichTextView';
import AsyncButton from '@/components/AsyncButton';
import { CommentMessages, CommentType } from '@/types/comment';

type Props = {
  comment: CommentType;
  isEditing: boolean;
  editContent: string;
  isSubmitting: boolean;
  messages: CommentMessages;
  onEditContentChange: (value: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSave: () => void;
  onDelete: () => void;
};

export default function CommentItem({
  comment,
  isEditing,
  editContent,
  isSubmitting,
  messages,
  onEditContentChange,
  onStartEdit,
  onCancelEdit,
  onSave,
  onDelete,
}: Props) {
  return (
    <Card shadow="sm">
      <CardBody>
        <div className="flex items-start gap-3">
          <UserAvatar username={comment.user?.name} avatarUrl={comment.user?.avatar_url} size={24} />
          <div className="flex-grow min-w-0">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="font-semibold text-sm">{comment.user?.name ?? '—'}</span>
                {comment.created_at && (
                  <span className="text-xs text-default-400 ml-2">{new Date(comment.created_at).toLocaleString()}</span>
                )}
              </div>
              {comment.can_edit && (
                <div className="flex gap-2">
                  <AsyncButton
                    aria-label="Edit Comment"
                    isIconOnly
                    size="sm"
                    variant="light"
                    onPress={onStartEdit}
                    isDisabled={isSubmitting}
                  >
                    <Edit2 size={16} />
                  </AsyncButton>
                  <AsyncButton
                    aria-label="Delete Comment"
                    isIconOnly
                    size="sm"
                    variant="light"
                    color="danger"
                    onPress={onDelete}
                    isDisabled={isSubmitting}
                  >
                    <Trash2 size={16} />
                  </AsyncButton>
                </div>
              )}
            </div>
            {isEditing ? (
              <div>
                <RichTextEditor value={editContent} onChange={onEditContentChange} isDisabled={isSubmitting} />
                <div className="flex gap-2 mt-2">
                  <AsyncButton size="sm" color="primary" onPress={onSave} isLoading={isSubmitting}>
                    {messages.save}
                  </AsyncButton>
                  <AsyncButton size="sm" variant="bordered" onPress={onCancelEdit} isDisabled={isSubmitting}>
                    {messages.cancel}
                  </AsyncButton>
                </div>
              </div>
            ) : (
              <RichTextView html={comment.body} />
            )}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
