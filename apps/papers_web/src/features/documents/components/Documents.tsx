'use client';

import { useProduct } from '@/features/workspace/model/ProductProvider';
import { ServerDocumentPage } from './ServerDocumentPage';
import { DocumentView } from './DocumentView';
import { PreviewDocumentEditor } from './PreviewDocumentEditor';

export function Documents(props: Parameters<typeof PreviewDocumentEditor>[0]) {
  const product = useProduct();
  if (product)
    return (
      <ServerDocumentPage
        key={product.account.user!.id + '/' + props.space + '/' + props.id}
        {...props}
      />
    );
  if (!props.edit)
    return (
      <DocumentView
        key={props.space + '/' + props.id + '/' + (props.params.preview || '')}
        {...props}
      />
    );
  return (
    <PreviewDocumentEditor
      key={props.space + '/' + props.id + '/' + props.edit}
      {...props}
    />
  );
}
