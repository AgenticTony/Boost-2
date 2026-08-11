/**
 * Boost by FCR shared design system.
 *
 * Both apps render these; neither owns them. Import tokens separately:
 *   @import "@boost/ui/tokens.css";
 */
export { cn } from "./lib/utils";
export { Button, buttonVariants, type ButtonProps } from "./button";
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "./card";
export { Input, type InputProps } from "./input";
export { Label } from "./label";
