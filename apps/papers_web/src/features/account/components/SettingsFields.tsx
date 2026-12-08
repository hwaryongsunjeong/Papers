
import { managementClassNames } from "@/components/common/ManagementStyles";
import { spaceTextColor } from '@/features/spaces/utils/spaceAppearance';
import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { SpaceColorPicker } from '@/features/spaces/components/SpaceColorPicker';
import { SpaceAvatarPicker } from '@/components/common/SpaceAvatarPicker';
import { Switch } from '@/components/ui';
import { inputClass } from '@/features/workspace/model/fields';
import { spaceColors, type Profile, type SpaceSettings, type emptyPasswords } from '@/features/account/utils/settingsModel';

export function SettingsField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className={managementClassNames("grid min-w-0 gap-2 text-sm font-medium")}>
      <label htmlFor={id}>{label}</label>
      {isValidElement(children)
        ? cloneElement(children as ReactElement<{ id?: string }>, { id })
        : children}
    </div>
  );
}
export function SettingSwitch({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const id = useId();
  return (
    <div className={managementClassNames("accountSwitches flex items-center justify-between gap-5 border-b border-border py-5 last:border-0")}>
      <div>
        <label htmlFor={id} className={managementClassNames("text-sm font-semibold")}>
          {title}
        </label>
        <p id={id + '-help'} className={managementClassNames("mt-1 text-sm text-muted-foreground")}>
          {description}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={id + '-help'}
        checked={checked}
        onCheckedChange={onChange}
      />
    </div>
  );
}
export function ProfileFields({
  value: p,
  onChange: change,
  email,
}: {
  value: Profile;
  onChange: (p: Profile) => void;
  email: string;
}) {
  return (
    <div className={managementClassNames("flex flex-col gap-7")}>
      <SpaceAvatarPicker
        density="compact"
        value={p.avatar}
        onChange={(avatar) => change({ ...p, avatar })}
        title="프로필 이미지 자르기"
        label="프로필 이미지"
        description="동료들이 나를 알아볼 수 있는 사진을 골라보세요."
        fallback={
          <span className={managementClassNames("text-xl font-bold")}>{p.name.slice(0, 1)}</span>
        }
      />
      <div className={managementClassNames("grid gap-6 sm:grid-cols-2")}>
        <SettingsField label="이름">
          <input
            className={managementClassNames(inputClass)}
            autoComplete="name"
            required
            maxLength={120}
            value={p.name}
            onChange={(e) => change({ ...p, name: e.target.value })}
          />
        </SettingsField>
        <SettingsField label="직무">
          <input
            className={managementClassNames(inputClass)}
            maxLength={120}
            placeholder="예: 게임 기획자 · 라이브 운영"
            value={p.job}
            onChange={(e) => change({ ...p, job: e.target.value })}
          />
        </SettingsField>
        <SettingsField label="이메일">
          <input
            className={managementClassNames(inputClass)}
            value={email}
            readOnly
            aria-readonly="true"
          />
        </SettingsField>
        <SettingsField label="집중하고 있는 업무">
          <input
            className={managementClassNames(inputClass)}
            maxLength={120}
            placeholder="예: 겨울 업데이트 준비"
            value={p.focus}
            onChange={(e) => change({ ...p, focus: e.target.value })}
          />
        </SettingsField>
        <SettingsField label="업무 시간">
          <input
            className={managementClassNames(inputClass)}
            maxLength={60}
            value={p.hours}
            onChange={(e) => change({ ...p, hours: e.target.value })}
          />
        </SettingsField>
        <SettingsField label="시간대">
          <select
            className={managementClassNames(inputClass)}
            value={p.timezone}
            onChange={(e) => change({ ...p, timezone: e.target.value })}
          >
            {[
              ['Asia/Seoul', '서울'],
              ['Asia/Tokyo', '도쿄'],
              ['America/Los_Angeles', '로스앤젤레스'],
              ['Europe/London', '런던'],
              ['UTC', 'UTC'],
            ].map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </SettingsField>
      </div>
      <SettingsField label="소개">
        <textarea
          className={managementClassNames(inputClass + ' min-h-32 resize-y')}
          maxLength={1000}
          placeholder="함께 일하는 동료에게 나를 소개해 주세요."
          value={p.bio}
          onChange={(e) => change({ ...p, bio: e.target.value })}
        />
      </SettingsField>
    </div>
  );
}
export function SpaceFields({
  value: s,
  onChange: change,
}: {
  value: SpaceSettings;
  onChange: (s: SpaceSettings) => void;
}) {
  return (
    <div className={managementClassNames("flex flex-col gap-7")}>
      <SpaceAvatarPicker
        density="compact"
        value={s.avatar}
        onChange={(avatar) => change({ ...s, avatar })}
        fallback={
          <span
            className={managementClassNames("grid size-full place-items-center font-bold text-[#303036]")}
            style={{ background: s.color, color: spaceTextColor(s.color) }}
          >
            {s.name.slice(0, 2)}
          </span>
        }
      />
      <SpaceColorPicker
        name={s.name}
        color={s.color}
        onChange={(key) => change({ ...s, color: spaceColors[key] })}
        disabled={!!s.avatar}
        showIcon={false}
      />
      <SettingsField label="부서 이름">
        <input
          className={managementClassNames(inputClass)}
          required
          maxLength={120}
          value={s.name}
          onChange={(e) => change({ ...s, name: e.target.value })}
        />
      </SettingsField>
      <SettingsField label="설명">
        <textarea
          className={managementClassNames(inputClass + ' min-h-32')}
          maxLength={1000}
          value={s.description}
          onChange={(e) => change({ ...s, description: e.target.value })}
        />
      </SettingsField>
      <SettingsField label="Steam 게임 ID (선택)">
        <input
          className={managementClassNames(inputClass)}
          maxLength={100}
          placeholder="예: 570"
          value={s.gameId ?? ''}
          onChange={(e) => change({ ...s, gameId: e.target.value || null })}
        />
      </SettingsField>
    </div>
  );
}
export function PasswordFields({
  value: p,
  onChange: change,
}: {
  value: typeof emptyPasswords;
  onChange: (p: typeof emptyPasswords) => void;
}) {
  return (
    <div className={managementClassNames("max-w-xl space-y-5")}>
      <p className={managementClassNames("text-sm text-muted-foreground")}>
        비밀번호를 변경하면 다른 기기에서 로그아웃됩니다. 현재 기기의 로그인은
        유지돼요.
      </p>
      {(
        [
          ['current', '현재 비밀번호', 'current-password'],
          ['next', '새 비밀번호', 'new-password'],
          ['confirm', '새 비밀번호 확인', 'new-password'],
        ] as const
      ).map(([key, label, complete]) => (
        <SettingsField key={key} label={label}>
          <input
            className={managementClassNames(inputClass)}
            type="password"
            autoComplete={complete}
            required
            minLength={key === 'current' ? 1 : 12}
            maxLength={128}
            value={p[key]}
            onChange={(e) => change({ ...p, [key]: e.target.value })}
          />
        </SettingsField>
      ))}
      <p className={managementClassNames("text-xs text-muted-foreground")}>
        새 비밀번호는 12~128자로 입력해 주세요.
      </p>
    </div>
  );
}
