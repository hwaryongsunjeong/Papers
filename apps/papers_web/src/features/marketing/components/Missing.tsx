import Image from 'next/image';

/** 오류 화면 종류. 404는 없는 페이지, 500은 서버 오류. */
export type MissingStatus = 404 | 500;

const copy = {
  404: {
    src: '/images/not-found.webp',
    alt: '길을 찾는 오목이',
    title: '찾으시는 페이지가 접혀서 사라졌어요',
    lines: [
      '주소가 바뀌었거나 삭제된 페이지일 수 있어요.',
      '오목이가 지도를 들고 같이 찾아볼게요.',
    ],
  },
  500: {
    src: '/images/server-error.webp',
    alt: '500 숫자 위에서 지도를 든 오목이',
    title: '잠깐 문제가 생겼어요',
    lines: [
      '서버에서 요청을 처리하지 못했어요.',
      '잠시 후 다시 시도해 주세요.',
    ],
  },
} as const;

// 정적 500 페이지(public/500.html)도 같은 문구·구성을 쓴다. 문구를 바꾸면 함께 바꾼다.
export function Missing({ status = 404 }: { status?: MissingStatus }) {
  const text = copy[status];
  return (
    <main className="grid min-h-dvh w-full place-items-center bg-background p-6 text-center">
      <section className="flex w-full max-w-2xl flex-col items-center gap-4">
        <Image
          src={text.src}
          alt={text.alt}
          width={760}
          height={507}
          sizes="(max-width: 768px) 90vw, 640px"
          className="h-auto max-h-[55dvh] w-full object-contain"
        />
        <h1 className="m-0 text-xl font-bold tracking-tight sm:text-2xl">
          {text.title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {text.lines[0]}
          <br />
          {text.lines[1]}
        </p>
      </section>
    </main>
  );
}
