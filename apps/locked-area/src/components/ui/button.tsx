/**
 * Re-export of the shared design system.
 *
 * The implementation lives in packages/ui so both apps render the same
 * component. This shim keeps the existing `@/components/ui/x` imports
 * working, so call sites did not have to change.
 */
// buttonVariants is a helper, not a component; same disable the
// original file carried before the implementation moved.
// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants, type ButtonProps } from "@boost/ui";
