import { Composition, Still } from 'remotion';
import { Dopamine, DOPAMINE_FRAMES } from './Dopamine';
import { InstagramLogo, LogoCheck } from './Logo';
import { Memory, MEMORY_FRAMES } from './Memory';
import { Money, MONEY_FRAMES } from './Money';
import { STORIES, Story } from './Stories';
import { COMIC_DAYS, COMIC_SIZE, DailyComic, DailyStory, TIP_DAYS, TipStory } from './DailyComic';
import { TRIP_FRAMES, Trip } from './Trip';
import { WATER_FRAMES, Water } from './Water';
import { LAUNCH_FRAMES, Launch } from './Launch';
import { AD_FRAMES, Ad } from './Ad';
import { NUTRITION_FRAMES, Nutrition } from './Nutrition';
import { COMPARE_SIZE, ThemeCompare } from './ThemeCompare';
import { Teaser } from './Teaser';
import { TEASER_FRAMES, TeaserVideo } from './TeaserVideo';
import { SyncSlide } from './SyncPost';
import { MOOD_SLIDES, MoodSlide } from './MoodPost';
import { COMPARE_SLIDES, CompareSlide } from './ComparePost';
import { EVENT_IDS, EventMedia } from './Events';
import { DISCIPLINE_FPS, DISCIPLINE_FRAMES, Discipline } from './Discipline';
import { PERFECT_FPS, PERFECT_FRAMES, Perfectionist } from './Perfectionist';
import { HABIT_FPS, HABIT_FRAMES, Habit } from './Habit';
import { NOT_LINEAR_FPS, NOT_LINEAR_FRAMES, NotLinear } from './NotLinear';
import { LADDER_FPS, LADDER_FRAMES, Ladder } from './Ladder';
import { COMFORT_FPS, COMFORT_FRAMES, ComfortZone } from './ComfortZone';
import { FLASH_FPS, FLASH_FRAMES, Flashlight } from './Flashlight';
import { SURR_FPS, SURR_FRAMES, Surroundings } from './Surroundings';
import { BEGINNER_FPS, BEGINNER_FRAMES, Beginner } from './Beginner';
import { PIT_FPS, PIT_FRAMES, PitStory } from './PitStory';
import { MentorStory } from './MentorStory';
import { IpadStory } from './IpadStory';
import { CompareStory } from './CompareStory';
import { FacebookCover } from './FacebookCover';
import { FeatureGraphic, STORE_CARDS, STORE_DEVICES, STORE_LANGS, StoreCard, type StoreDevice } from './StoreCards';

// The "clean" cut keeps the effects but drops the soundtrack, for adding a trending sound in-app.
const CUTS = [
  { id: 'Dopamine', music: true },
  { id: 'DopamineClean', music: false },
] as const;

export const RemotionRoot = () => (
  <>
    <Composition id="Ladder" component={Ladder} durationInFrames={LADDER_FRAMES} fps={LADDER_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="LadderClean" component={Ladder} durationInFrames={LADDER_FRAMES} fps={LADDER_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="ComfortZone" component={ComfortZone} durationInFrames={COMFORT_FRAMES} fps={COMFORT_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="ComfortZoneClean" component={ComfortZone} durationInFrames={COMFORT_FRAMES} fps={COMFORT_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="Flashlight" component={Flashlight} durationInFrames={FLASH_FRAMES} fps={FLASH_FPS} width={1080} height={1920} />
    <Composition id="Surroundings" component={Surroundings} durationInFrames={SURR_FRAMES} fps={SURR_FPS} width={1080} height={1920} defaultProps={{ music: true }} />
    <Still id="compare-story" component={CompareStory} width={1080} height={1920} />
    <Still id="facebook-cover" component={FacebookCover} width={1640} height={856} />
    <Still id="ipad-story" component={IpadStory} width={1080} height={1920} />
    <Still id="mentor-story" component={MentorStory} width={1080} height={1920} />
    <Still id="pit-story" component={PitStory} width={1080} height={1920} defaultProps={{ still: { top: 2.85, bottom: 4.0 } }} />
    <Composition id="PitStory" component={PitStory} durationInFrames={PIT_FRAMES} fps={PIT_FPS} width={1080} height={1920} />
    <Composition id="SurroundingsNoMusic" component={Surroundings} durationInFrames={SURR_FRAMES} fps={SURR_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="Beginner" component={Beginner} durationInFrames={BEGINNER_FRAMES} fps={BEGINNER_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="BeginnerMusic" component={Beginner} durationInFrames={BEGINNER_FRAMES} fps={BEGINNER_FPS} width={1080} height={1920} defaultProps={{ music: true }} />
    <Composition id="NotLinear" component={NotLinear} durationInFrames={NOT_LINEAR_FRAMES} fps={NOT_LINEAR_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="Habit" component={Habit} durationInFrames={HABIT_FRAMES} fps={HABIT_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="Perfectionist" component={Perfectionist} durationInFrames={PERFECT_FRAMES} fps={PERFECT_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    <Composition id="Discipline" component={Discipline} durationInFrames={DISCIPLINE_FRAMES} fps={DISCIPLINE_FPS} width={1080} height={1920} defaultProps={{ music: false }} />
    {CUTS.map((cut) => (
      <Composition
        key={cut.id}
        id={cut.id}
        component={Dopamine}
        durationInFrames={DOPAMINE_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ music: cut.music }}
      />
    ))}
    {[
      { id: 'Memory', music: true },
      { id: 'MemoryClean', music: false },
    ].map((cut) => (
      <Composition
        key={cut.id}
        id={cut.id}
        component={Memory}
        durationInFrames={MEMORY_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ music: cut.music }}
      />
    ))}
    {[
      { id: 'Money', music: true },
      { id: 'MoneyClean', music: false },
      { id: 'MoneySfx', music: false, pad: false },
      // Cut to the phonk track HEADPHONK by Walen (credit the artist when posting).
      { id: 'MoneyPhonk', music: false, pad: false, beat: true },
      // Not for posting: Instagram's UI zones drawn on top, for checking the layout.
      { id: 'MoneyGuides', music: true, guides: true },
    ].map((cut) => (
      <Composition
        key={cut.id}
        id={cut.id}
        component={Money}
        durationInFrames={MONEY_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ music: cut.music, pad: 'pad' in cut ? cut.pad : true, guides: 'guides' in cut ? cut.guides : false, beat: 'beat' in cut ? cut.beat : false }}
      />
    ))}
    {[
      { id: 'Trip', music: true, pad: true, guides: false },
      { id: 'TripClean', music: false, pad: true, guides: false },
      { id: 'TripSfx', music: false, pad: false, guides: false },
      // Not for posting: Instagram's UI zones on top.
      { id: 'TripGuides', music: true, pad: true, guides: true },
    ].map((cut) => (
      <Composition
        key={cut.id}
        id={cut.id}
        component={Trip}
        durationInFrames={TRIP_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ music: cut.music, pad: cut.pad, guides: cut.guides }}
      />
    ))}
    {[
      { id: 'Water', music: true, pad: true, guides: false },
      { id: 'WaterClean', music: false, pad: true, guides: false },
      { id: 'WaterSfx', music: false, pad: false, guides: false },
      // Not for posting: Instagram's UI zones on top.
      { id: 'WaterGuides', music: true, pad: true, guides: true },
    ].map((cut) => (
      <Composition
        key={cut.id}
        id={cut.id}
        component={Water}
        durationInFrames={WATER_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ music: cut.music, pad: cut.pad, guides: cut.guides }}
      />
    ))}
    {[
      { id: 'Launch', music: true, pad: true, guides: false },
      { id: 'LaunchClean', music: false, pad: true, guides: false },
      { id: 'LaunchSfx', music: false, pad: false, guides: false },
      // Not for posting: Instagram's UI zones on top.
      { id: 'LaunchGuides', music: true, pad: true, guides: true },
    ].map((cut) => (
      <Composition
        key={cut.id}
        id={cut.id}
        component={Launch}
        durationInFrames={LAUNCH_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ music: cut.music, pad: cut.pad, guides: cut.guides }}
      />
    ))}
    <Composition id="Ad" component={Ad} durationInFrames={AD_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ guides: false }} />
    {/* Not for posting: Instagram and Meta-ads UI zones on top. */}
    <Composition id="AdGuides" component={Ad} durationInFrames={AD_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ guides: true }} />
    <Composition id="Nutrition" component={Nutrition} durationInFrames={NUTRITION_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ guides: false }} />
    <Composition id="NutritionGuides" component={Nutrition} durationInFrames={NUTRITION_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ guides: true }} />
    <Still id="ThemeCompare" component={ThemeCompare} width={COMPARE_SIZE.width} height={COMPARE_SIZE.height} />
    <Still id="Teaser" component={Teaser} width={1080} height={1920} defaultProps={{ day: 'Today', time: '2 PM' }} />
    {Array.from({ length: MOOD_SLIDES }, (_, n) => (
      <Still key={`mood-${n}`} id={`mood-post-${n + 1}`} component={MoodSlide} width={1080} height={1350} defaultProps={{ n }} />
    ))}
    {Array.from({ length: COMPARE_SLIDES }, (_, n) => (
      <Still key={`compare-${n}`} id={`compare-post-${n + 1}`} component={CompareSlide} width={1080} height={1350} defaultProps={{ n }} />
    ))}
    {([1, 2, 3] as const).map((n) => (
      <Still key={n} id={`sync-post-${n}`} component={SyncSlide} width={1080} height={1350} defaultProps={{ n }} />
    ))}
    <Composition id="TeaserVideo" component={TeaserVideo} durationInFrames={TEASER_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ day: 'Today', time: '2 PM' }} />
    {EVENT_IDS.map((event) => (
      <Still key={`${event}-card`} id={`event-${event}-card`} component={EventMedia} width={1920} height={1080} defaultProps={{ event, portrait: false }} />
    ))}
    {EVENT_IDS.map((event) => (
      <Still key={`${event}-page`} id={`event-${event}-page`} component={EventMedia} width={1080} height={1920} defaultProps={{ event, portrait: true }} />
    ))}
    {COMIC_DAYS.flatMap((c) => {
      const n = String(c.day).padStart(2, '0');
      return [
        // Morning stories (usually one, a lead-in without the ending), then the post: a 3-slide carousel.
        ...(c.stories ?? []).map((_, shot) => (
          <Still key={`story-${n}-${shot}`} id={`comic-${n}-story-${shot + 1}`} component={DailyStory} width={1080} height={1920} defaultProps={{ day: c.day, shot }} />
        )),
        ...[0, 1, 2].map((part) => (
          <Still key={`post-${n}-${part}`} id={`comic-${n}-post-${part + 1}`} component={DailyComic} width={1080} height={COMIC_SIZE.post.height} defaultProps={{ day: c.day, part, format: 'post' as const }} />
        )),
      ];
    })}
    {TIP_DAYS.map((t) => (
      <Still key={`tip-${t.n}`} id={`tip-${String(t.n).padStart(2, '0')}`} component={TipStory} width={1080} height={1920} defaultProps={{ n: t.n }} />
    ))}
    {STORE_LANGS.map((lang) => (
      <Still key={`feature-${lang}`} id={`store-feature-${lang}`} component={FeatureGraphic} width={1024} height={500} defaultProps={{ lang }} />
    ))}
    {(Object.keys(STORE_DEVICES) as StoreDevice[]).flatMap((device) =>
      STORE_LANGS.flatMap((lang) =>
        STORE_CARDS.map((_, i) => (
          <Still
            key={`store-${device}-${lang}-${i + 1}`}
            id={`store-${device}-${lang}-${String(i + 1).padStart(2, '0')}`}
            component={StoreCard}
            width={STORE_DEVICES[device].width}
            height={STORE_DEVICES[device].height}
            defaultProps={{ n: i + 1, lang, device }}
          />
        )),
      ),
    )}
    <Still id="InstagramLogo" component={InstagramLogo} width={1080} height={1080} />
    <Still id="LogoCheck" component={LogoCheck} width={900} height={480} />
    {STORIES.map((story, index) => (
      <Still
        key={index}
        id={`story-${story.folder}-${story.file}`}
        component={Story}
        width={story.width ?? 1080}
        height={story.square ? 1080 : (story.height ?? 1920)}
        defaultProps={{ index, folder: story.folder, file: story.file }}
      />
    ))}
  </>
);
