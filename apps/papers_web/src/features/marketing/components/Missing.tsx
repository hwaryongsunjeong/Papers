import Image from 'next/image';
export function Missing() {
  return (
    <main className="grid h-dvh w-full place-items-center overflow-hidden bg-background p-6 text-center">
      <section className="flex max-h-full max-w-2xl flex-col items-center gap-4">
        <Image
          src="/images/not-found.webp"
          alt="길을 찾는 오목이"
          width={760}
          height={507}
          sizes="(max-width: 768px) 90vw, 640px"
          className="h-auto max-h-[55dvh] w-full object-contain"
        />
        <h1 className="m-0 text-xl font-bold tracking-tight sm:text-2xl">
          찾으시는 페이지가 접혀서 사라졌어요
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          주소가 바뀌었거나 삭제된 페이지일 수 있어요.
          <br />
          오목이가 지도를 들고 같이 찾아볼게요.
        </p>
      </section>
    </main>
  );
}
