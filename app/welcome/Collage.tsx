/* eslint-disable @next/next/no-img-element, react/no-unescaped-entities, react/jsx-no-comment-textnodes -- decorative pictures and sample code text, as in the design */
import type { ReactNode } from "react";

const icons = {
  code: (
    <path
      d="M20 18 6 32l14 14M44 18l14 14-14 14M37 9 27 55"
      fill="none"
      stroke="currentColor"
      strokeWidth="5.5"
    />
  ),
  data: (
    <g fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round">
      <rect x="4" y="8" width="56" height="39" rx="3" />
      <path d="M32 47v8M20 56.5h24" />
      <path d="M37 38v-7M44 38V27M51 38V22" strokeWidth="4.5" />
      <path d="m35 23 6-5 4 3 8-7" strokeWidth="2.5" />
      <circle cx="22" cy="25" r="8.5" />
      <path d="m16 31-7 8" strokeWidth="5" />
    </g>
  ),
  ideas: (
    <g fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round">
      <path d="M32 55C25 49 16 48 6 49V26h5M32 55c7-6 16-7 26-6V26h-5" />
      <path d="M32 60c-7-5-16-6-26-5M32 60c7-5 16-6 26-5" strokeWidth="2.5" />
      <path
        d="M27 37c0-5-6-7-6-14a11 11 0 0 1 22 0c0 7-6 9-6 14Z"
        fill="currentColor"
      />
      <path d="M28 42h8M29 46h6" />
      <path d="M32 7V2M21 9l-2.5-4M43 9l2.5-4" strokeWidth="2.5" />
    </g>
  ),
};

/* Colours: k = keyword, v = variable, s = string, c = comment. */
const code: ReactNode[] = [
  <><i className="s">'role_id'</i>      =&gt; <i className="v">$role</i>,</>,
  <><i className="s">'resource_id'</i>  =&gt; <i className="v">$resource</i>,</>,
  <>]);</>,
  <><b>if</b> (<i className="v">$access</i> === <i className="k">false</i>) {"{"}</>,
  <>  <i className="c">// No access left, drop the rule</i></>,
  <>  <i className="v">$rules</i>-&gt;delete(<i className="v">$id</i>);</>,
  <>{"}"} <b>else</b> {"{"}</>,
  <>  <i className="c">// Save the new access level</i></>,
  <>  <i className="v">$rules</i>-&gt;update(<i className="v">$id</i>, [</>,
  <>    <i className="s">'access'</i> =&gt; <i className="v">$access</i>,</>,
  <>  ]);</>,
  <>{"}"}</>,
  <></>,
  <><b>foreach</b> (<i className="v">$rules</i> <b>as</b> <i className="v">$rule</i>) {"{"}</>,
  <>  <b>if</b> (!<i className="v">$rule</i>-&gt;active) {"{"}</>,
  <>    <b>continue</b>;</>,
  <>  {"}"}</>,
];

function Panel(props: {
  name: keyof typeof icons;
  children: ReactNode;
}) {
  return (
    <div className={`panel panel-${props.name}`}>
      <div className="panel-media">{props.children}</div>
      <div className="tile">
        <svg viewBox="0 0 64 64">{icons[props.name]}</svg>
      </div>
    </div>
  );
}

/** Decorative artwork. It scales as one unit, so the pieces always line up. */
export function Collage() {
  return (
    <div className="collage" aria-hidden="true">
      <Panel name="code">
        <pre>
          {code.map((line, i) => (
            <span key={i}>
              {line}
              {"\n"}
            </span>
          ))}
        </pre>
      </Panel>
      <Panel name="data">
        <img src="/art/spreadsheet.webp" alt="" />
      </Panel>
      <Panel name="ideas">
        <img src="/art/ideas.webp" alt="" />
      </Panel>
      <span className="dots dots-low" />
      <img className="laptop" src="/art/laptop.webp" alt="" />
    </div>
  );
}
