import { Injector } from 'didi';

export type Module = any;
export type Schema = any;

export interface Data {
  [x: string]: any;
}

export interface Errors {
  [x: string]: string[];
}

export interface ExpressionLanguage {
  isExpression(value: any): boolean;
  getVariableNames(expression: string, options?: { type?: string }): string[];
  evaluate(expression: string, data?: Data): any;
  evaluateUnaryTest(expression: string, data?: Data): boolean | null;
}

export interface Templating {
  isTemplate(value: any): boolean;
  getVariableNames(template: string): string[];
  evaluate(
    template: string,
    context: Data,
    options?: { debug?: boolean; strict?: boolean; buildDebugString?: Function; sanitizer?: Function },
  ): any;
}

export type FormProperty = 'readOnly' | 'disabled' | string;
export type FormEvent = 'submit' | 'changed' | 'signal' | string;

export interface SignalEvent {
  name: string;
  data: Data;
  path: (string | number)[];
}

export interface FormAction {
  id: string;
  role: 'previous' | 'next' | 'submit' | 'reset' | 'signal';
  label: string;
  placement: 'inline' | 'footer';
  available: boolean;
  signal?: { name: string; validate?: boolean };
}

type FormEventHandler<T extends FormEvent> = T extends 'signal'
  ? (event: SignalEvent) => void
  : T extends 'formActions.changed'
    ? (event: { actions: FormAction[] }) => void
    : Function;

export interface OnFormEvent {
  <T extends FormEvent>(type: T, handler: FormEventHandler<T>): void;
  <T extends FormEvent>(type: T, priority: number, handler: FormEventHandler<T>): void;
}

export interface FormProperties {
  [x: string]: any;
}

export interface FormOptions {
  additionalModules?: Module[];
  container?: Element | null | string;
  injector?: Injector;
  modules?: Module[];
  formActions?: { render?: boolean };
  paging?: {
    /**
     * Page header rendered above the pages of a multi-page form, off by default.
     *
     * - `progress`: "Page 2 of 3 · Guardian"
     * - `steps`: one button per included page; navigating forward validates
     *   the current page only, navigating backward does not validate
     */
    renderHeader?: 'progress' | 'steps';
  };
  properties?: FormProperties;
}

export interface CreateFormOptions extends FormOptions {
  data?: Data;
  schema: Schema;
}

export { Injector };
