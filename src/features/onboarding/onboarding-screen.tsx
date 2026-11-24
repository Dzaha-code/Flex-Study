"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/field";
import { IconCheck, IconPlay } from "@/components/ui/icons";
import { Chip, Panel } from "@/components/ui/surface";
import { useAppStore } from "@/data/store";
import { useSyncStore } from "@/data/sync/sync-store";
import { todayISO } from "@/domain";
import { useI18n, type MessageKey } from "@/i18n";
import { cn } from "@/lib/utils";
import { pickLocalized, TEMPLATES } from "@/templates";
import { BlockListEditor } from "@/features/settings/plan-editor";
import { SignInForm } from "@/features/settings/sync-panel";

type Step = "name" | "account" | "template" | "tune" | "ready";

const STEP_LABELS: Record<Step, MessageKey> = {
  name: "onboarding.stepName",
  account: "onboarding.stepAccount",
  template: "onboarding.step1",
  tune: "onboarding.step2",
  ready: "onboarding.step3",
};

/**
 * Onboarding without an account, and without a dead end: Stabilo asks for a
 * name, the account is offered once and can be skipped, then a template, then
 * Today with the first block already live.
 */
export function OnboardingScreen() {
  const { t, locale } = useI18n();
  const applyTemplate = useAppStore((state) => state.applyTemplate);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const updateStabilo = useAppStore((state) => state.updateStabilo);
  const stabilo = useAppStore((state) => state.stabilo);
  const blockTemplates = useAppStore((state) => state.templates);
  const instances = useAppStore((state) => state.instances);
  const categories = useAppStore((state) => state.categories);
  // Read once, in an initialiser: reading the clock during render is not pure,
  // and onboarding never spans midnight.
  const [today] = useState(() => todayISO(Date.now()));
  const todayCount = instances.filter((instance) => instance.date === today).length;

  const configured = useSyncStore((state) => state.configured);
  const email = useSyncStore((state) => state.email);
  const initSync = useSyncStore((state) => state.init);

  // The shell is what normally starts sync, and it is not mounted yet.
  useEffect(() => {
    void initSync();
  }, [initSync]);

  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState(stabilo.nickname);
  // Whether the account already brought a plan along. Captured when leaving the
  // account step, so choosing a template later cannot flip it mid-render.
  const [planFromAccount, setPlanFromAccount] = useState(false);

  const order: Step[] = configured
    ? ["name", "account", "template", "tune", "ready"]
    : ["name", "template", "tune", "ready"];
  const index = order.indexOf(step);

  const go = (next: Step) => setStep(next);

  const stepChip = (key: Step, position: number) => {
    const done = position < index;
    const active = position === index;
    return (
      <li key={key} className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "flex size-7 items-center justify-center rounded-full border text-label",
            active
              ? "border-accent bg-accent text-accent-ink"
              : done
                ? "border-ok text-ok"
                : "border-line-strong text-ink-muted",
          )}
        >
          {done ? <IconCheck width={14} height={14} /> : position + 1}
        </span>
        <span
          className={cn("text-label", active ? "font-medium text-ink" : "text-ink-muted")}
        >
          {t(STEP_LABELS[key])}
        </span>
        {position < order.length - 1 ? (
          <span aria-hidden="true" className="h-px w-6 bg-line" />
        ) : null}
      </li>
    );
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-2">
        <p className="text-label font-medium text-accent">{t("app.name")}</p>
        <h1 className="text-display">{t("onboarding.title")}</h1>
        <p className="text-meta text-ink-muted measure">{t("onboarding.subtitle")}</p>
      </header>

      <ol className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {order.map((key, position) => stepChip(key, position))}
      </ol>

      <p role="status" className="sr-only">
        {t("onboarding.stepLabel", { current: index + 1, total: order.length })}
      </p>

      {step === "name" ? (
        <Panel className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-1 flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-surface text-accent"
            >
              <span className="size-2.5 rounded-full bg-accent" />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="text-title">{t("onboarding.nameTitle")}</h2>
              <p className="measure text-meta text-ink-muted">{t("onboarding.nameBody")}</p>
            </div>
          </div>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void updateStabilo({ nickname: name.trim() }).then(() => {
                go(configured ? "account" : "template");
              });
            }}
          >
            <TextInput
              label={t("onboarding.nameLabel")}
              placeholder={t("onboarding.namePlaceholder")}
              maxLength={24}
              autoComplete="given-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
              className="max-w-sm"
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit">{t("onboarding.nameContinue")}</Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  void updateStabilo({ nickname: "" }).then(() => {
                    go(configured ? "account" : "template");
                  });
                }}
              >
                {t("common.skip")}
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}

      {step === "account" ? (
        <Panel className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-title">{t("onboarding.accountTitle")}</h2>
              <Chip>{t("onboarding.accountOptional")}</Chip>
            </div>
            <p className="measure text-meta text-ink-muted">{t("onboarding.accountBody")}</p>
          </div>
          {email === null ? (
            <SignInForm />
          ) : (
            <p className="text-meta text-ok">{t("onboarding.accountSignedIn", { email })}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setPlanFromAccount(blockTemplates.length > 0);
                go("template");
              }}
            >
              {email === null ? t("onboarding.accountSkip") : t("onboarding.continue")}
            </Button>
          </div>
        </Panel>
      ) : null}

      {step === "template" ? (
        planFromAccount ? (
          <Panel className="flex flex-col gap-3">
            <h2 className="text-title">{t("onboarding.accountPlanTitle")}</h2>
            <p className="measure text-meta text-ink-muted">{t("onboarding.accountPlanBody")}</p>
            <ul className="flex flex-wrap gap-2">
              <li>
                <Chip>{t("settings.count.blocks", { count: blockTemplates.length })}</Chip>
              </li>
              <li>
                <Chip>{t("settings.count.categories", { count: categories.length })}</Chip>
              </li>
            </ul>
            <div>
              <Button onClick={() => go("tune")}>
                {t("onboarding.continue")}
                <IconPlay />
              </Button>
            </div>
          </Panel>
        ) : (
          <>
            <h2 className="text-title">{t("onboarding.chooseTitle")}</h2>
            <ul className="flex flex-col gap-3">
              {TEMPLATES.map((template) => (
                <li key={template.templateId}>
                  <Panel className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1">
                      <h3 className="text-title">{pickLocalized(template.name, locale)}</h3>
                      <p className="text-meta text-ink-muted measure">
                        {pickLocalized(template.description, locale)}
                      </p>
                      {template.audienceKey ? (
                        <p className="text-label text-ink-muted">
                          {t(template.audienceKey as MessageKey)}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        onClick={() => {
                          void applyTemplate(template.templateId, {
                            completeOnboarding: false,
                          }).then((applied) => {
                            // Never advance past a template that did not land:
                            // that is how the first screen ends up empty with no
                            // explanation.
                            if (applied) go("tune");
                          });
                        }}
                      >
                        <IconPlay />
                        {template.blocks.length === 0
                          ? t("onboarding.useEmpty")
                          : t("onboarding.useTemplate")}
                      </Button>
                      <Chip>
                        {t("onboarding.blocksPreview", {
                          count: template.blocks.length,
                          categories: template.categories.length,
                        })}
                      </Chip>
                    </div>
                  </Panel>
                </li>
              ))}
            </ul>
          </>
        )
      ) : null}

      {step === "tune" ? (
        <>
          <Panel>
            <p className="mb-3 text-meta text-ink-muted measure">{t("onboarding.tuneHint")}</p>
            <BlockListEditor dense />
          </Panel>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => go("ready")}>{t("onboarding.continue")}</Button>
            <Button variant="ghost" onClick={() => go("ready")}>
              {t("common.skip")}
            </Button>
          </div>
        </>
      ) : null}

      {step === "ready" ? (
        <Panel className="flex flex-col gap-3">
          {/* "Your first block is ready" is a lie when the empty starter was
              chosen or when the plan has nothing scheduled today. */}
          <h2 className="text-title">
            {blockTemplates.length === 0
              ? t("onboarding.readyTitleEmpty")
              : todayCount === 0
                ? t("onboarding.readyTitleLater")
                : t("onboarding.readyTitle")}
          </h2>
          <p className="text-meta text-ink-muted measure">
            {blockTemplates.length === 0
              ? t("onboarding.readyBodyEmpty")
              : todayCount === 0
                ? t("onboarding.readyBodyLater", { blocks: blockTemplates.length })
                : t("onboarding.readyBody")}
          </p>
          <ul className="flex flex-wrap gap-2">
            <li>
              <Chip>{t("settings.count.blocks", { count: blockTemplates.length })}</Chip>
            </li>
            <li>
              <Chip>{t("settings.count.categories", { count: categories.length })}</Chip>
            </li>
          </ul>
          <div>
            <Button onClick={() => void updateSettings({ onboardingCompleted: true })}>
              <IconPlay />
              {t("onboarding.openToday")}
            </Button>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
