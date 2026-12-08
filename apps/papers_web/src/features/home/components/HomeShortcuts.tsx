'use client';
import { homeClassNames } from "@/features/home/components/homeStyles";

import Link from 'next/link';

import { Bell } from 'lucide-react';

import type { DashboardState } from '../hooks/useDashboard';
export function HomeShortcuts(model: DashboardState) {
  const { product, setPicker } = model;
  return (
        <section className={homeClassNames("homeV3Quick")}>
          <button className={homeClassNames("request")} onClick={() => setPicker(true)}>
            <small>{product ? 'AI 작성 준비 중' : 'AI 작성'}</small>
            <h2>오목이에게 요청하기</h2>
            <p>
              {product
                ? '문서 도우미의 연결 상태를 확인해 보세요'
                : '쓰고 싶은 내용을 말하면 초안을 만들어 줘요'}
            </p>
          </button>
          <Link className={homeClassNames("guide")} href="/guide">
            <small>가이드</small>
            <h2>사용법 알아보기</h2>
            <p>처음이라면 3분 가이드부터 읽어 보세요</p>
          </Link>
          <Link className={homeClassNames("updates")} href="/notifications">
            <span>
              <Bell size={22} />
            </span>
            <div>
              <h2>팀 소식 확인하기</h2>
              <p>검토 요청과 문서의 새 소식을 모아 봐요</p>
            </div>
          </Link>
        </section>
  );
}
