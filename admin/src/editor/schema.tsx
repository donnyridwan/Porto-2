import { BlockNoteSchema, createCodeBlockSpec, defaultBlockSpecs, defaultProps } from '@blocknote/core';
import { codeBlockOptions } from '@blocknote/code-block';
import { createReactBlockSpec } from '@blocknote/react';
import { useState } from 'react';

const EMOJIS = ['💡', '📌', '✅', '⚠️', '❗', '🔥', '🚀', '🎯', '📊', '📈', '🧠', '✨', '📝', '💬', '🔍', '⭐', '🏆', '⏱️', '🎨', '🛠️', '📱', '💻', 'ℹ️', '❓'];

// Notion-style callout: emoji + inline text on a coloured background.
export const Callout = createReactBlockSpec(
  {
    type: 'callout',
    propSchema: {
      textAlignment: defaultProps.textAlignment,
      textColor: defaultProps.textColor,
      backgroundColor: { default: 'gray' as const },
      emoji: { default: '💡' },
    },
    content: 'inline',
  },
  {
    render: ({ block, editor, contentRef }) => {
      const [open, setOpen] = useState(false);
      return (
        <div className="cms-callout" data-background-color={block.props.backgroundColor}>
          <div className="cms-callout-emoji" contentEditable={false}>
            <button type="button" title="Ganti ikon" onClick={() => editor.isEditable && setOpen((o) => !o)}>{block.props.emoji}</button>
            {open && (
              <div className="cms-emoji-grid">
                {EMOJIS.map((e) => (
                  <button key={e} type="button" onClick={() => { editor.updateBlock(block, { props: { emoji: e } }); setOpen(false); }}>{e}</button>
                ))}
              </div>
            )}
          </div>
          <div className="cms-callout-text" ref={contentRef} />
        </div>
      );
    },
    toExternalHTML: ({ block, contentRef }) => (
      <div className="callout" data-background-color={block.props.backgroundColor}>
        <span className="callout-emoji">{block.props.emoji}</span>
        <p ref={contentRef} />
      </div>
    ),
  },
);

export const schema = BlockNoteSchema.create({
  blockSpecs: {
    ...defaultBlockSpecs,
    codeBlock: createCodeBlockSpec(codeBlockOptions),
    callout: Callout(),
  },
});

export type CmsEditor = typeof schema.BlockNoteEditor;
