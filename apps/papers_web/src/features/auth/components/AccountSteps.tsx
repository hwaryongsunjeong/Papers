
import { authClassNames } from "@/features/auth/components/authStyles";
export function AccountSteps({ current }: { current: 1 | 2 }) {
  return (
    <ol className={authClassNames("pb-components-account-steps-steps")} aria-label="가입 단계">
      <li aria-current={current === 1 ? 'step' : undefined}>
        <b>1</b>계정
      </li>
      <li aria-current={current === 2 ? 'step' : undefined}>
        <b>2</b>회사
      </li>
    </ol>
  );
}
