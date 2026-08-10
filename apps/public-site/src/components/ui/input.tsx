/**
 * Re-export of the shared design system.
 *
 * The implementation lives in packages/ui so both apps render the same
 * component. This shim keeps the existing `@/components/ui/x` imports
 * working, so call sites did not have to change.
 */
export { Input, type InputProps } from "@boost/ui";
