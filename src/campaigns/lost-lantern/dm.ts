// DM-only content for The Lost Lantern, from the artifact's DM guide.
export { monsters, encounters, rolls } from './dm-tools';
export { dmArt as art } from './art-pack-dm';
export { secrets } from './dm-content';
import { clockHtml } from './guide';
export { scenes, templates } from './dm-battle';
export { shops } from './dm-shop';
// Loaded lazily by the DM view only, so it is not part of the player and TV screens.
export const secretHtml = `<div class="secret">
        <h3>The secret behind the story</h3>
        <p>Twenty years ago, 14-year-old <b>Morwen Vell</b>, Old Bram's apprentice, accidentally set the mill on fire. Thornwick blamed her and drove her out. She grew up alone in a tower in the Hollow Fen.</p>
        <p>There she met <b>the Pale Whisper</b>, a spirit of cold and forgetting whose power is trapped in the lantern's flame. It told her that stealing the lantern would make the village beg her to come home. Really, it wants the flame to die so it can go free.</p>
        <p><b>Morwen isn't evil, just hurt and being used.</b> The best ending comes when the heroes talk her round and fight the Whisper together.</p>
      </div>` + clockHtml;
// Each act as a run sheet of steps (read-alouds, buttons and rolls in the step that uses them).
export { acts, talk, gifts, edges, boons, clock } from './guide';
