"use client";

import { startTransition, useActionState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

// 같은 feature 내부 → 상대경로. 배럴(@/features/pension)은 server-only queries 를
// 재export 하므로 client 컴포넌트에서 import 하면 빌드가 깨진다.
import { updateSubscriberAction } from "../actions";
import {
  updateSubscriberSchema,
  type UpdateSubscriberInput,
} from "../schema";

import type { ActionState } from "../types";

type SubscriberEditFormProps = { defaultName: string; defaultEmployer: string };

const INITIAL: ActionState = { ok: false };

// 가입자 정보 수정 폼. RHF + zodResolver(클라 검증) → useActionState(서버 액션 상태).
export function SubscriberEditForm({
  defaultName,
  defaultEmployer,
}: SubscriberEditFormProps): React.ReactElement {
  const [state, formAction, isPending] = useActionState(
    updateSubscriberAction,
    INITIAL,
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdateSubscriberInput>({
    resolver: zodResolver(updateSubscriberSchema),
    defaultValues: { name: defaultName, employer: defaultEmployer },
  });

  // RHF 로 클라 검증 통과 시 FormData 를 만들어 서버 액션을 transition 안에서 호출.
  const onValid = (data: UpdateSubscriberInput): void => {
    const formData = new FormData();
    formData.set("name", data.name);
    formData.set("employer", data.employer);
    startTransition(() => formAction(formData));
  };

  return (
    <form onSubmit={handleSubmit(onValid)} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        이름
        <input
          {...register("name")}
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
        {errors.name && (
          <span className="text-xs text-red-600">{errors.name.message}</span>
        )}
      </label>
      <label className="flex flex-col gap-1 text-sm">
        회사명
        <input
          {...register("employer")}
          className="rounded-lg border border-black/15 px-3 py-2 dark:border-white/20"
        />
        {errors.employer && (
          <span className="text-xs text-red-600">
            {errors.employer.message}
          </span>
        )}
      </label>
      {state.message && (
        <p
          className={
            state.ok ? "text-sm text-green-600" : "text-sm text-red-600"
          }
        >
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-foreground py-3 text-background disabled:opacity-60"
      >
        {isPending ? "저장 중…" : "저장"}
      </button>
    </form>
  );
}
