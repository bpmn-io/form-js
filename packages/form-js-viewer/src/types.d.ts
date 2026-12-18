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
export type FormEvent = 'submit' | 'changed' | 'signal' | 'multipage.pageChange' | 'multipage.pageChanged' | string;

export interface SignalEvent {
  name: string;
  data: Data;
  path: (string | number)[];
}

type FormEventHandler<T extends FormEvent> = T extends 'signal' ? (event: SignalEvent) => void : Function;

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
  properties?: FormProperties;
}

export interface CreateFormOptions extends FormOptions {
  data?: Data;
  schema: Schema;
}

export { Injector };
