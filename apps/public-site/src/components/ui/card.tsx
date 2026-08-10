/**
 * Re-export of the shared design system.
 *
 * The implementation lives in packages/ui so both apps render the same
 * component. This shim keeps the existing `@/components/ui/x` imports
 * working, so call sites did not have to change.
 */
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@boost/ui";
