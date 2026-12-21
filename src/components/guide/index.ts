import Callout from "./Callout.astro";
import FeatureCheck from "./FeatureCheck.astro";
import FinderLink from "./FinderLink.astro";
import Link from "./Link.astro";
import ReciterList from "./ReciterList.astro";
import Screenshot from "./Screenshot.astro";
import Step from "./Step.astro";
import Steps from "./Steps.astro";
import WbwLanguages from "./WbwLanguages.astro";
import DataTable from "../DataTable.astro";

/** Components every guide MDX file can use without importing them; `table` renders Markdown tables with the site-wide table style. */
export const guideComponents = { Callout, FeatureCheck, FinderLink, Link, ReciterList, Screenshot, Step, Steps, WbwLanguages, table: DataTable };
