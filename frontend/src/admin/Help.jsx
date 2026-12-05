import { HELP_URL } from './shared';

/** Link to the matching part of the admin guide. */
export default function HelpLink({ anchor, topic }) {
  return (
    <a className="adm-help" href={`${HELP_URL}#${anchor}`} target="_blank" rel="noreferrer">
      <span aria-hidden="true">?</span> Help<span className="adm-sr">: {topic} (opens in new tab)</span>
    </a>
  );
}
