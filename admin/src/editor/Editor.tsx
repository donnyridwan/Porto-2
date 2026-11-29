import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import { filterSuggestionItems, insertOrUpdateBlockForSlashMenu } from '@blocknote/core';
import { BlockNoteView } from '@blocknote/mantine';
import { getDefaultReactSlashMenuItems, SuggestionMenuController, useCreateBlockNote } from '@blocknote/react';
import { displayUrl } from '../upload';
import { CmsEditor, schema } from './schema';

interface Props {
  initialBlocks: unknown[];
  onChange: (blocks: unknown[], html: string) => void;
  upload: (file: File) => Promise<string>;
}

function slashItems(editor: CmsEditor) {
  const items = getDefaultReactSlashMenuItems(editor);
  const callout = {
    title: 'Callout',
    subtext: 'Highlight a note with an icon',
    aliases: ['callout', 'note', 'info', 'tip', 'warning'],
    group: 'Basic blocks',
    icon: <span style={{ fontSize: 16 }}>💡</span>,
    onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'callout' }),
  };
  const at = items.findIndex((i) => i.title === 'Quote');
  items.splice(at >= 0 ? at + 1 : items.length, 0, callout);
  return items;
}

export default function Editor({ initialBlocks, onChange, upload }: Props) {
  const editor = useCreateBlockNote({
    schema,
    initialContent: initialBlocks.length ? (initialBlocks as never) : undefined,
    uploadFile: upload,
    resolveFileUrl: async (url) => displayUrl(url),
    tables: { splitCells: true, cellBackgroundColor: true, cellTextColor: true, headers: true },
    placeholders: { emptyDocument: "Tulis sesuatu, atau ketik '/' untuk perintah…", default: "Ketik '/' untuk perintah" },
  });
  (window as unknown as { __cmsEditor?: unknown }).__cmsEditor = editor; // handy for debugging from the console
  return (
    <BlockNoteView
      editor={editor}
      theme="light"
      slashMenu={false}
      onChange={() => {
        const blocks = editor.document;
        onChange(blocks, editor.blocksToHTMLLossy(blocks));
      }}
    >
      <SuggestionMenuController triggerCharacter="/" getItems={async (q) => filterSuggestionItems(slashItems(editor), q)} />
    </BlockNoteView>
  );
}
