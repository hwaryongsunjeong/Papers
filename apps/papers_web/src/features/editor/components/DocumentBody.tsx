import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import {
  WorkspaceProse,
  WorkspaceScroll,
} from '@/features/workspace/components/WorkspacePrimitives';
import { Fragment } from 'react';

function bodyText(text: string) {
  return text
    .split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : part.startsWith('*') && part.endsWith('*') ? (
        <em key={i}>{part.slice(1, -1)}</em>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
}

export function DocumentBody({ body }: { body: string }) {
  return (
    <WorkspaceProse>
      <div className={'prose'}>
        {body.split(/\n\s*\n/).map((block, index) => {
          const [heading, ...lines] = block.split('\n');
          if (lines.length && lines.every((line) => line.includes('|'))) {
            const [headers, ...rows] = lines.map((line) =>
              line.split('|').map((cell) => cell.trim()),
            );
            return (
              <section key={index}>
                <h3>{heading}</h3>
                <WorkspaceScroll>
                  <div className={marketingClassNames('scroll')}>
                    <table>
                      <thead>
                        <tr>
                          {headers.map((cell, i) => (
                            <th key={i}>{cell}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row, i) => (
                          <tr key={i}>
                            {row.map((cell, j) => (
                              <td key={j}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </WorkspaceScroll>
              </section>
            );
          }
          return /^\d+\./.test(heading) ? (
            <section key={index}>
              <h3>{heading}</h3>
              <p>{bodyText(lines.join('\n'))}</p>
            </section>
          ) : (
            <p key={index}>
              {bodyText(block.replace(/^[-] /gm, '• ').replace(/^> /gm, '❝ '))}
            </p>
          );
        })}
      </div>
    </WorkspaceProse>
  );
}
