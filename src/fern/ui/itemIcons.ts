/**
 * User item icons (the `icon` of an account, category or loan) drawn as Lucide glyphs, so every icon has the same
 * size and stroke as the rest of the app. The stored value never changes:
 * - Classic names stay as stored: `ic_custom_<name>_<size>` names (`food2`, `bank`, …) and the Kotlin picker's "new
 *   format" drawable names (`ic_vue_money_wallet`, …). Each maps to the closest glyph (brand and crypto logos, which
 *   Lucide doesn't draw, to generic ones). The Kotlin app still draws its own artwork for these.
 * - `lucide:<glyph>` (e.g. `lucide:shopping-cart`): Fern-only extra icons. Classic names never contain `:`, so these can't
 *   collide; the Kotlin app shows its fallback icon for them.
 * Deep imports keep the bundle small (Metro has no tree shaking): a glyph must be imported here to be drawable. Check
 * that `node_modules/lucide-react-native/dist/esm/icons/<name>.mjs` exists (some `.d.ts` names are stale aliases).
 */
import type { LucideIcon } from 'lucide-react-native';
import AccessibilityIcon from 'lucide-react-native/icons/accessibility';
import ActivityIcon from 'lucide-react-native/icons/activity';
import AirVentIcon from 'lucide-react-native/icons/air-vent';
import AlarmClockIcon from 'lucide-react-native/icons/alarm-clock';
import AmbulanceIcon from 'lucide-react-native/icons/ambulance';
import AnchorIcon from 'lucide-react-native/icons/anchor';
import AntennaIcon from 'lucide-react-native/icons/antenna';
import AppWindowIcon from 'lucide-react-native/icons/app-window';
import AppleIcon from 'lucide-react-native/icons/apple';
import ArchiveIcon from 'lucide-react-native/icons/archive';
import ArmchairIcon from 'lucide-react-native/icons/armchair';
import ArrowLeftRightIcon from 'lucide-react-native/icons/arrow-left-right';
import AtomIcon from 'lucide-react-native/icons/atom';
import AudioLinesIcon from 'lucide-react-native/icons/audio-lines';
import AwardIcon from 'lucide-react-native/icons/award';
import BabyIcon from 'lucide-react-native/icons/baby';
import BackpackIcon from 'lucide-react-native/icons/backpack';
import BadgeCheckIcon from 'lucide-react-native/icons/badge-check';
import BadgeDollarSignIcon from 'lucide-react-native/icons/badge-dollar-sign';
import BadgePercentIcon from 'lucide-react-native/icons/badge-percent';
import BaggageClaimIcon from 'lucide-react-native/icons/baggage-claim';
import BalloonIcon from 'lucide-react-native/icons/balloon';
import BananaIcon from 'lucide-react-native/icons/banana';
import BandageIcon from 'lucide-react-native/icons/bandage';
import BangladeshiTakaIcon from 'lucide-react-native/icons/bangladeshi-taka';
import BanknoteIcon from 'lucide-react-native/icons/banknote';
import BanknoteArrowDownIcon from 'lucide-react-native/icons/banknote-arrow-down';
import BanknoteArrowUpIcon from 'lucide-react-native/icons/banknote-arrow-up';
import BarcodeIcon from 'lucide-react-native/icons/barcode';
import BathIcon from 'lucide-react-native/icons/bath';
import BatteryChargingIcon from 'lucide-react-native/icons/battery-charging';
import BatteryFullIcon from 'lucide-react-native/icons/battery-full';
import BatteryMediumIcon from 'lucide-react-native/icons/battery-medium';
import BedIcon from 'lucide-react-native/icons/bed';
import BedDoubleIcon from 'lucide-react-native/icons/bed-double';
import BeefIcon from 'lucide-react-native/icons/beef';
import BeerIcon from 'lucide-react-native/icons/beer';
import BellIcon from 'lucide-react-native/icons/bell';
import BicepsFlexedIcon from 'lucide-react-native/icons/biceps-flexed';
import BikeIcon from 'lucide-react-native/icons/bike';
import BinocularsIcon from 'lucide-react-native/icons/binoculars';
import BirdIcon from 'lucide-react-native/icons/bird';
import BirdhouseIcon from 'lucide-react-native/icons/birdhouse';
import BitcoinIcon from 'lucide-react-native/icons/bitcoin';
import BlocksIcon from 'lucide-react-native/icons/blocks';
import BluetoothIcon from 'lucide-react-native/icons/bluetooth';
import BoneIcon from 'lucide-react-native/icons/bone';
import BookIcon from 'lucide-react-native/icons/book';
import BookHeartIcon from 'lucide-react-native/icons/book-heart';
import BookOpenIcon from 'lucide-react-native/icons/book-open';
import BookmarkIcon from 'lucide-react-native/icons/bookmark';
import BoomBoxIcon from 'lucide-react-native/icons/boom-box';
import BotIcon from 'lucide-react-native/icons/bot';
import BoxIcon from 'lucide-react-native/icons/box';
import BracesIcon from 'lucide-react-native/icons/braces';
import BrainIcon from 'lucide-react-native/icons/brain';
import BriefcaseIcon from 'lucide-react-native/icons/briefcase';
import BriefcaseBusinessIcon from 'lucide-react-native/icons/briefcase-business';
import BriefcaseMedicalIcon from 'lucide-react-native/icons/briefcase-medical';
import BroccoliIcon from 'lucide-react-native/icons/broccoli';
import BroomIcon from 'lucide-react-native/icons/broom';
import BrushIcon from 'lucide-react-native/icons/brush';
import BrushCleaningIcon from 'lucide-react-native/icons/brush-cleaning';
import BugIcon from 'lucide-react-native/icons/bug';
import BuildingIcon from 'lucide-react-native/icons/building';
import BuildingComplexIcon from 'lucide-react-native/icons/building-complex';
import BusIcon from 'lucide-react-native/icons/bus';
import BusFrontIcon from 'lucide-react-native/icons/bus-front';
import CakeIcon from 'lucide-react-native/icons/cake';
import CakeSliceIcon from 'lucide-react-native/icons/cake-slice';
import CalculatorIcon from 'lucide-react-native/icons/calculator';
import CalendarIcon from 'lucide-react-native/icons/calendar';
import CalendarCheckIcon from 'lucide-react-native/icons/calendar-check';
import CalendarDaysIcon from 'lucide-react-native/icons/calendar-days';
import CalendarHeartIcon from 'lucide-react-native/icons/calendar-heart';
import CalendarSyncIcon from 'lucide-react-native/icons/calendar-sync';
import CameraIcon from 'lucide-react-native/icons/camera';
import CandyIcon from 'lucide-react-native/icons/candy';
import CandyCaneIcon from 'lucide-react-native/icons/candy-cane';
import CaptionsIcon from 'lucide-react-native/icons/captions';
import CarIcon from 'lucide-react-native/icons/car';
import CarBatteryIcon from 'lucide-react-native/icons/car-battery';
import CarFrontIcon from 'lucide-react-native/icons/car-front';
import CarTaxiFrontIcon from 'lucide-react-native/icons/car-taxi-front';
import CaravanIcon from 'lucide-react-native/icons/caravan';
import CarrotIcon from 'lucide-react-native/icons/carrot';
import CastIcon from 'lucide-react-native/icons/cast';
import CastleIcon from 'lucide-react-native/icons/castle';
import CatIcon from 'lucide-react-native/icons/cat';
import ChartBarIcon from 'lucide-react-native/icons/chart-bar';
import ChartCandlestickIcon from 'lucide-react-native/icons/chart-candlestick';
import ChartColumnIcon from 'lucide-react-native/icons/chart-column';
import ChartLineIcon from 'lucide-react-native/icons/chart-line';
import ChartNoAxesColumnIncreasingIcon from 'lucide-react-native/icons/chart-no-axes-column-increasing';
import ChartPieIcon from 'lucide-react-native/icons/chart-pie';
import ChefHatIcon from 'lucide-react-native/icons/chef-hat';
import ChessKnightIcon from 'lucide-react-native/icons/chess-knight';
import ChurchIcon from 'lucide-react-native/icons/church';
import CigaretteIcon from 'lucide-react-native/icons/cigarette';
import CircleIcon from 'lucide-react-native/icons/circle';
import CircleDollarSignIcon from 'lucide-react-native/icons/circle-dollar-sign';
import CircleParkingIcon from 'lucide-react-native/icons/circle-parking';
import CirclePlayIcon from 'lucide-react-native/icons/circle-play';
import CitrusIcon from 'lucide-react-native/icons/citrus';
import ClapperboardIcon from 'lucide-react-native/icons/clapperboard';
import ClipboardIcon from 'lucide-react-native/icons/clipboard';
import ClipboardListIcon from 'lucide-react-native/icons/clipboard-list';
import ClockIcon from 'lucide-react-native/icons/clock';
import CloudIcon from 'lucide-react-native/icons/cloud';
import CloudLightningIcon from 'lucide-react-native/icons/cloud-lightning';
import CloudRainIcon from 'lucide-react-native/icons/cloud-rain';
import CloudSnowIcon from 'lucide-react-native/icons/cloud-snow';
import CloudSunIcon from 'lucide-react-native/icons/cloud-sun';
import CloverIcon from 'lucide-react-native/icons/clover';
import CodeIcon from 'lucide-react-native/icons/code';
import CodeXmlIcon from 'lucide-react-native/icons/code-xml';
import CoffeeIcon from 'lucide-react-native/icons/coffee';
import CogIcon from 'lucide-react-native/icons/cog';
import CoinsIcon from 'lucide-react-native/icons/coins';
import CompassIcon from 'lucide-react-native/icons/compass';
import ComponentIcon from 'lucide-react-native/icons/component';
import ConciergeBellIcon from 'lucide-react-native/icons/concierge-bell';
import ConstructionIcon from 'lucide-react-native/icons/construction';
import ContactIcon from 'lucide-react-native/icons/contact';
import CookieIcon from 'lucide-react-native/icons/cookie';
import CookingPotIcon from 'lucide-react-native/icons/cooking-pot';
import CpuIcon from 'lucide-react-native/icons/cpu';
import CreditCardIcon from 'lucide-react-native/icons/credit-card';
import CreditCardCheckIcon from 'lucide-react-native/icons/credit-card-check';
import CreditCardMinusIcon from 'lucide-react-native/icons/credit-card-minus';
import CreditCardPlusIcon from 'lucide-react-native/icons/credit-card-plus';
import CreditCardReaderIcon from 'lucide-react-native/icons/credit-card-reader';
import CroissantIcon from 'lucide-react-native/icons/croissant';
import CrossIcon from 'lucide-react-native/icons/cross';
import CrownIcon from 'lucide-react-native/icons/crown';
import CupSodaIcon from 'lucide-react-native/icons/cup-soda';
import CupcakeIcon from 'lucide-react-native/icons/cupcake';
import CurrencyIcon from 'lucide-react-native/icons/currency';
import DatabaseIcon from 'lucide-react-native/icons/database';
import DessertIcon from 'lucide-react-native/icons/dessert';
import DiamondIcon from 'lucide-react-native/icons/diamond';
import DicesIcon from 'lucide-react-native/icons/dices';
import Disc3Icon from 'lucide-react-native/icons/disc-3';
import DnaIcon from 'lucide-react-native/icons/dna';
import DogIcon from 'lucide-react-native/icons/dog';
import DollarSignIcon from 'lucide-react-native/icons/dollar-sign';
import DonutIcon from 'lucide-react-native/icons/donut';
import DoorOpenIcon from 'lucide-react-native/icons/door-open';
import DramaIcon from 'lucide-react-native/icons/drama';
import DrillIcon from 'lucide-react-native/icons/drill';
import DropletIcon from 'lucide-react-native/icons/droplet';
import DropletsIcon from 'lucide-react-native/icons/droplets';
import DrumIcon from 'lucide-react-native/icons/drum';
import DrumstickIcon from 'lucide-react-native/icons/drumstick';
import DumbbellIcon from 'lucide-react-native/icons/dumbbell';
import EarthIcon from 'lucide-react-native/icons/earth';
import EggIcon from 'lucide-react-native/icons/egg';
import EggFriedIcon from 'lucide-react-native/icons/egg-fried';
import EighthNotesIcon from 'lucide-react-native/icons/eighth-notes';
import EuroIcon from 'lucide-react-native/icons/euro';
import EvChargerIcon from 'lucide-react-native/icons/ev-charger';
import EyeIcon from 'lucide-react-native/icons/eye';
import FaceGrinningIcon from 'lucide-react-native/icons/face-grinning';
import FaceNeutralIcon from 'lucide-react-native/icons/face-neutral';
import FaceSlightlyFrowningIcon from 'lucide-react-native/icons/face-slightly-frowning';
import FaceSlightlySmilingIcon from 'lucide-react-native/icons/face-slightly-smiling';
import FactoryIcon from 'lucide-react-native/icons/factory';
import FanIcon from 'lucide-react-native/icons/fan';
import FeatherIcon from 'lucide-react-native/icons/feather';
import FerrisWheelIcon from 'lucide-react-native/icons/ferris-wheel';
import FileSpreadsheetIcon from 'lucide-react-native/icons/file-spreadsheet';
import FileTextIcon from 'lucide-react-native/icons/file-text';
import FilmIcon from 'lucide-react-native/icons/film';
import FingerprintPatternIcon from 'lucide-react-native/icons/fingerprint-pattern';
import FishIcon from 'lucide-react-native/icons/fish';
import FishSymbolIcon from 'lucide-react-native/icons/fish-symbol';
import FishingRodIcon from 'lucide-react-native/icons/fishing-rod';
import FlagIcon from 'lucide-react-native/icons/flag';
import FlameIcon from 'lucide-react-native/icons/flame';
import FlaskConicalIcon from 'lucide-react-native/icons/flask-conical';
import FlowerIcon from 'lucide-react-native/icons/flower';
import Flower2Icon from 'lucide-react-native/icons/flower-2';
import FolderIcon from 'lucide-react-native/icons/folder';
import FolderHeartIcon from 'lucide-react-native/icons/folder-heart';
import FolderSyncIcon from 'lucide-react-native/icons/folder-sync';
import FootprintsIcon from 'lucide-react-native/icons/footprints';
import FrameIcon from 'lucide-react-native/icons/frame';
import FuelIcon from 'lucide-react-native/icons/fuel';
import GamepadIcon from 'lucide-react-native/icons/gamepad';
import Gamepad2Icon from 'lucide-react-native/icons/gamepad-2';
import GamepadDirectionalIcon from 'lucide-react-native/icons/gamepad-directional';
import GaugeIcon from 'lucide-react-native/icons/gauge';
import GavelIcon from 'lucide-react-native/icons/gavel';
import GemIcon from 'lucide-react-native/icons/gem';
import GhostIcon from 'lucide-react-native/icons/ghost';
import GiftIcon from 'lucide-react-native/icons/gift';
import GlassWaterIcon from 'lucide-react-native/icons/glass-water';
import GlassesIcon from 'lucide-react-native/icons/glasses';
import GlobeIcon from 'lucide-react-native/icons/globe';
import GoalIcon from 'lucide-react-native/icons/goal';
import GraduationCapIcon from 'lucide-react-native/icons/graduation-cap';
import GroceriesIcon from 'lucide-react-native/icons/groceries';
import GuitarIcon from 'lucide-react-native/icons/guitar';
import HamburgerIcon from 'lucide-react-native/icons/hamburger';
import HammerIcon from 'lucide-react-native/icons/hammer';
import HandCoinsIcon from 'lucide-react-native/icons/hand-coins';
import HandHeartIcon from 'lucide-react-native/icons/hand-heart';
import HandHelpingIcon from 'lucide-react-native/icons/hand-helping';
import HandPlatterIcon from 'lucide-react-native/icons/hand-platter';
import HandbagIcon from 'lucide-react-native/icons/handbag';
import HandshakeIcon from 'lucide-react-native/icons/handshake';
import HardDriveIcon from 'lucide-react-native/icons/hard-drive';
import HardHatIcon from 'lucide-react-native/icons/hard-hat';
import HashIcon from 'lucide-react-native/icons/hash';
import HatGlassesIcon from 'lucide-react-native/icons/hat-glasses';
import HeadphonesIcon from 'lucide-react-native/icons/headphones';
import HeadsetIcon from 'lucide-react-native/icons/headset';
import HeartIcon from 'lucide-react-native/icons/heart';
import HeartHandshakeIcon from 'lucide-react-native/icons/heart-handshake';
import HeartPlusIcon from 'lucide-react-native/icons/heart-plus';
import HeartPulseIcon from 'lucide-react-native/icons/heart-pulse';
import HeaterIcon from 'lucide-react-native/icons/heater';
import HelicopterIcon from 'lucide-react-native/icons/helicopter';
import HexagonIcon from 'lucide-react-native/icons/hexagon';
import HikingStickIcon from 'lucide-react-native/icons/hiking-stick';
import HospitalIcon from 'lucide-react-native/icons/hospital';
import HotelIcon from 'lucide-react-native/icons/hotel';
import HourglassIcon from 'lucide-react-native/icons/hourglass';
import HouseIcon from 'lucide-react-native/icons/house';
import HouseHeartIcon from 'lucide-react-native/icons/house-heart';
import HouseWifiIcon from 'lucide-react-native/icons/house-wifi';
import HousesIcon from 'lucide-react-native/icons/houses';
import IceCreamConeIcon from 'lucide-react-native/icons/ice-cream-cone';
import IdCardIcon from 'lucide-react-native/icons/id-card';
import ImageIcon from 'lucide-react-native/icons/image';
import InboxIcon from 'lucide-react-native/icons/inbox';
import IndianRupeeIcon from 'lucide-react-native/icons/indian-rupee';
import InfinityIcon from 'lucide-react-native/icons/infinity';
import IvBagIcon from 'lucide-react-native/icons/iv-bag';
import JapaneseYenIcon from 'lucide-react-native/icons/japanese-yen';
import JoystickIcon from 'lucide-react-native/icons/joystick';
import KanbanIcon from 'lucide-react-native/icons/kanban';
import KayakIcon from 'lucide-react-native/icons/kayak';
import KazakhTengeIcon from 'lucide-react-native/icons/kazakh-tenge';
import KeyIcon from 'lucide-react-native/icons/key';
import KeyRoundIcon from 'lucide-react-native/icons/key-round';
import KeyboardIcon from 'lucide-react-native/icons/keyboard';
import LampIcon from 'lucide-react-native/icons/lamp';
import LampDeskIcon from 'lucide-react-native/icons/lamp-desk';
import LandmarkIcon from 'lucide-react-native/icons/landmark';
import LanguagesIcon from 'lucide-react-native/icons/languages';
import LaptopIcon from 'lucide-react-native/icons/laptop';
import LayersIcon from 'lucide-react-native/icons/layers';
import LayoutGridIcon from 'lucide-react-native/icons/layout-grid';
import LayoutTemplateIcon from 'lucide-react-native/icons/layout-template';
import LeafIcon from 'lucide-react-native/icons/leaf';
import LeafyGreenIcon from 'lucide-react-native/icons/leafy-green';
import LibraryIcon from 'lucide-react-native/icons/library';
import LifeBuoyIcon from 'lucide-react-native/icons/life-buoy';
import LightbulbIcon from 'lucide-react-native/icons/lightbulb';
import LinkIcon from 'lucide-react-native/icons/link';
import Link2Icon from 'lucide-react-native/icons/link-2';
import ListTodoIcon from 'lucide-react-native/icons/list-todo';
import LockIcon from 'lucide-react-native/icons/lock';
import LuggageIcon from 'lucide-react-native/icons/luggage';
import MailIcon from 'lucide-react-native/icons/mail';
import MailOpenIcon from 'lucide-react-native/icons/mail-open';
import MailPenIcon from 'lucide-react-native/icons/mail-pen';
import MailSearchIcon from 'lucide-react-native/icons/mail-search';
import MailboxIcon from 'lucide-react-native/icons/mailbox';
import MapIcon from 'lucide-react-native/icons/map';
import MapPinIcon from 'lucide-react-native/icons/map-pin';
import MapPinSearchIcon from 'lucide-react-native/icons/map-pin-search';
import MapPinnedIcon from 'lucide-react-native/icons/map-pinned';
import MartiniIcon from 'lucide-react-native/icons/martini';
import MedalIcon from 'lucide-react-native/icons/medal';
import MegaphoneIcon from 'lucide-react-native/icons/megaphone';
import MessageCircleIcon from 'lucide-react-native/icons/message-circle';
import MessageCircleHeartIcon from 'lucide-react-native/icons/message-circle-heart';
import MessageCircleMoreIcon from 'lucide-react-native/icons/message-circle-more';
import MessageSquareDotIcon from 'lucide-react-native/icons/message-square-dot';
import MessageSquareMoreIcon from 'lucide-react-native/icons/message-square-more';
import MessageSquareTextIcon from 'lucide-react-native/icons/message-square-text';
import MessagesSquareIcon from 'lucide-react-native/icons/messages-square';
import MicIcon from 'lucide-react-native/icons/mic';
import MicVocalIcon from 'lucide-react-native/icons/mic-vocal';
import MicrochipIcon from 'lucide-react-native/icons/microchip';
import MicroscopeIcon from 'lucide-react-native/icons/microscope';
import MicrowaveIcon from 'lucide-react-native/icons/microwave';
import MilkIcon from 'lucide-react-native/icons/milk';
import MirrorRoundIcon from 'lucide-react-native/icons/mirror-round';
import MonitorIcon from 'lucide-react-native/icons/monitor';
import MonitorPlayIcon from 'lucide-react-native/icons/monitor-play';
import MonitorSmartphoneIcon from 'lucide-react-native/icons/monitor-smartphone';
import MoonIcon from 'lucide-react-native/icons/moon';
import MosqueIcon from 'lucide-react-native/icons/mosque';
import MotorbikeIcon from 'lucide-react-native/icons/motorbike';
import MountainIcon from 'lucide-react-native/icons/mountain';
import MountainSnowIcon from 'lucide-react-native/icons/mountain-snow';
import MouseIcon from 'lucide-react-native/icons/mouse';
import NetworkIcon from 'lucide-react-native/icons/network';
import NewspaperIcon from 'lucide-react-native/icons/newspaper';
import NotebookIcon from 'lucide-react-native/icons/notebook';
import NotebookPenIcon from 'lucide-react-native/icons/notebook-pen';
import NotebookTabsIcon from 'lucide-react-native/icons/notebook-tabs';
import OmegaIcon from 'lucide-react-native/icons/omega';
import OrigamiIcon from 'lucide-react-native/icons/origami';
import PackageIcon from 'lucide-react-native/icons/package';
import PackageCheckIcon from 'lucide-react-native/icons/package-check';
import PackageOpenIcon from 'lucide-react-native/icons/package-open';
import PaintBucketIcon from 'lucide-react-native/icons/paint-bucket';
import PaintRollerIcon from 'lucide-react-native/icons/paint-roller';
import PaletteIcon from 'lucide-react-native/icons/palette';
import PandaIcon from 'lucide-react-native/icons/panda';
import PaperBagIcon from 'lucide-react-native/icons/paper-bag';
import PaperclipIcon from 'lucide-react-native/icons/paperclip';
import ParkingMeterIcon from 'lucide-react-native/icons/parking-meter';
import PartyPopperIcon from 'lucide-react-native/icons/party-popper';
import PawPrintIcon from 'lucide-react-native/icons/paw-print';
import PenIcon from 'lucide-react-native/icons/pen';
import PenToolIcon from 'lucide-react-native/icons/pen-tool';
import PencilIcon from 'lucide-react-native/icons/pencil';
import PencilRulerIcon from 'lucide-react-native/icons/pencil-ruler';
import PercentIcon from 'lucide-react-native/icons/percent';
import PerfumeBottleIcon from 'lucide-react-native/icons/perfume-bottle';
import PersonStandingIcon from 'lucide-react-native/icons/person-standing';
import PhilippinePesoIcon from 'lucide-react-native/icons/philippine-peso';
import PhoneIcon from 'lucide-react-native/icons/phone';
import PhoneCallIcon from 'lucide-react-native/icons/phone-call';
import PianoIcon from 'lucide-react-native/icons/piano';
import PiggyBankIcon from 'lucide-react-native/icons/piggy-bank';
import PillIcon from 'lucide-react-native/icons/pill';
import PillBottleIcon from 'lucide-react-native/icons/pill-bottle';
import PinIcon from 'lucide-react-native/icons/pin';
import PizzaIcon from 'lucide-react-native/icons/pizza';
import PlaneIcon from 'lucide-react-native/icons/plane';
import PlaneLandingIcon from 'lucide-react-native/icons/plane-landing';
import PlaneTakeoffIcon from 'lucide-react-native/icons/plane-takeoff';
import PlantPotIcon from 'lucide-react-native/icons/plant-pot';
import PlayIcon from 'lucide-react-native/icons/play';
import PlayingCardsIcon from 'lucide-react-native/icons/playing-cards';
import PlugIcon from 'lucide-react-native/icons/plug';
import PlugZapIcon from 'lucide-react-native/icons/plug-zap';
import PodiumIcon from 'lucide-react-native/icons/podium';
import PopcornIcon from 'lucide-react-native/icons/popcorn';
import PoundSterlingIcon from 'lucide-react-native/icons/pound-sterling';
import PowerIcon from 'lucide-react-native/icons/power';
import PresentationIcon from 'lucide-react-native/icons/presentation';
import PrinterIcon from 'lucide-react-native/icons/printer';
import PuzzleIcon from 'lucide-react-native/icons/puzzle';
import QrCodeIcon from 'lucide-react-native/icons/qr-code';
import RabbitIcon from 'lucide-react-native/icons/rabbit';
import RadarIcon from 'lucide-react-native/icons/radar';
import RadioIcon from 'lucide-react-native/icons/radio';
import RainbowIcon from 'lucide-react-native/icons/rainbow';
import ReceiptIcon from 'lucide-react-native/icons/receipt';
import ReceiptCentIcon from 'lucide-react-native/icons/receipt-cent';
import ReceiptEuroIcon from 'lucide-react-native/icons/receipt-euro';
import ReceiptTextIcon from 'lucide-react-native/icons/receipt-text';
import RectangleEllipsisIcon from 'lucide-react-native/icons/rectangle-ellipsis';
import RecycleIcon from 'lucide-react-native/icons/recycle';
import RefreshCcwIcon from 'lucide-react-native/icons/refresh-ccw';
import RefrigeratorIcon from 'lucide-react-native/icons/refrigerator';
import RibbonIcon from 'lucide-react-native/icons/ribbon';
import RoadIcon from 'lucide-react-native/icons/road';
import RocketIcon from 'lucide-react-native/icons/rocket';
import RollerCoasterIcon from 'lucide-react-native/icons/roller-coaster';
import RoseIcon from 'lucide-react-native/icons/rose';
import RouteIcon from 'lucide-react-native/icons/route';
import RouterIcon from 'lucide-react-native/icons/router';
import RssIcon from 'lucide-react-native/icons/rss';
import RugbyBallIcon from 'lucide-react-native/icons/rugby-ball';
import RussianRubleIcon from 'lucide-react-native/icons/russian-ruble';
import SailboatIcon from 'lucide-react-native/icons/sailboat';
import SaladIcon from 'lucide-react-native/icons/salad';
import SandwichIcon from 'lucide-react-native/icons/sandwich';
import SatelliteDishIcon from 'lucide-react-native/icons/satellite-dish';
import SaudiRiyalIcon from 'lucide-react-native/icons/saudi-riyal';
import ScaleIcon from 'lucide-react-native/icons/scale';
import ScanBarcodeIcon from 'lucide-react-native/icons/scan-barcode';
import SchoolIcon from 'lucide-react-native/icons/school';
import ScissorsIcon from 'lucide-react-native/icons/scissors';
import ScissorsLineDashedIcon from 'lucide-react-native/icons/scissors-line-dashed';
import ScooterIcon from 'lucide-react-native/icons/scooter';
import SearchIcon from 'lucide-react-native/icons/search';
import SendIcon from 'lucide-react-native/icons/send';
import ServerIcon from 'lucide-react-native/icons/server';
import Settings2Icon from 'lucide-react-native/icons/settings-2';
import ShapesIcon from 'lucide-react-native/icons/shapes';
import Share2Icon from 'lucide-react-native/icons/share-2';
import ShellIcon from 'lucide-react-native/icons/shell';
import ShieldIcon from 'lucide-react-native/icons/shield';
import ShieldCheckIcon from 'lucide-react-native/icons/shield-check';
import ShieldHouseIcon from 'lucide-react-native/icons/shield-house';
import ShieldKeyholeIcon from 'lucide-react-native/icons/shield-keyhole';
import ShieldPlusIcon from 'lucide-react-native/icons/shield-plus';
import ShieldUserIcon from 'lucide-react-native/icons/shield-user';
import ShipIcon from 'lucide-react-native/icons/ship';
import ShirtIcon from 'lucide-react-native/icons/shirt';
import ShoppingBagIcon from 'lucide-react-native/icons/shopping-bag';
import ShoppingBasketIcon from 'lucide-react-native/icons/shopping-basket';
import ShoppingCartIcon from 'lucide-react-native/icons/shopping-cart';
import ShovelIcon from 'lucide-react-native/icons/shovel';
import ShowerHeadIcon from 'lucide-react-native/icons/shower-head';
import SigmaIcon from 'lucide-react-native/icons/sigma';
import SignpostIcon from 'lucide-react-native/icons/signpost';
import SlidersHorizontalIcon from 'lucide-react-native/icons/sliders-horizontal';
import SmartphoneIcon from 'lucide-react-native/icons/smartphone';
import SmartphoneChargingIcon from 'lucide-react-native/icons/smartphone-charging';
import SnowflakeIcon from 'lucide-react-native/icons/snowflake';
import SoapDispenserDropletIcon from 'lucide-react-native/icons/soap-dispenser-droplet';
import SofaIcon from 'lucide-react-native/icons/sofa';
import SolarPanelIcon from 'lucide-react-native/icons/solar-panel';
import SoupIcon from 'lucide-react-native/icons/soup';
import SparklesIcon from 'lucide-react-native/icons/sparkles';
import SpeakerIcon from 'lucide-react-native/icons/speaker';
import SplineIcon from 'lucide-react-native/icons/spline';
import SportShoeIcon from 'lucide-react-native/icons/sport-shoe';
import SprayCanIcon from 'lucide-react-native/icons/spray-can';
import SproutIcon from 'lucide-react-native/icons/sprout';
import SquareIcon from 'lucide-react-native/icons/square';
import SquareCodeIcon from 'lucide-react-native/icons/square-code';
import SquarePenIcon from 'lucide-react-native/icons/square-pen';
import SquirrelIcon from 'lucide-react-native/icons/squirrel';
import StarIcon from 'lucide-react-native/icons/star';
import StethoscopeIcon from 'lucide-react-native/icons/stethoscope';
import StickyNoteIcon from 'lucide-react-native/icons/sticky-note';
import StoreIcon from 'lucide-react-native/icons/store';
import SunIcon from 'lucide-react-native/icons/sun';
import SunsetIcon from 'lucide-react-native/icons/sunset';
import SwatchBookIcon from 'lucide-react-native/icons/swatch-book';
import SwissFrancIcon from 'lucide-react-native/icons/swiss-franc';
import SwordsIcon from 'lucide-react-native/icons/swords';
import SyringeIcon from 'lucide-react-native/icons/syringe';
import TabletIcon from 'lucide-react-native/icons/tablet';
import TabletSmartphoneIcon from 'lucide-react-native/icons/tablet-smartphone';
import TabletsIcon from 'lucide-react-native/icons/tablets';
import TagIcon from 'lucide-react-native/icons/tag';
import TagsIcon from 'lucide-react-native/icons/tags';
import TargetIcon from 'lucide-react-native/icons/target';
import TelescopeIcon from 'lucide-react-native/icons/telescope';
import TentIcon from 'lucide-react-native/icons/tent';
import TentTreeIcon from 'lucide-react-native/icons/tent-tree';
import TerminalIcon from 'lucide-react-native/icons/terminal';
import TextAlignCenterIcon from 'lucide-react-native/icons/text-align-center';
import TextAlignEndIcon from 'lucide-react-native/icons/text-align-end';
import TextAlignJustifyCenterIcon from 'lucide-react-native/icons/text-align-justify-center';
import TextAlignStartIcon from 'lucide-react-native/icons/text-align-start';
import TheaterIcon from 'lucide-react-native/icons/theater';
import ThermometerIcon from 'lucide-react-native/icons/thermometer';
import ThumbsDownIcon from 'lucide-react-native/icons/thumbs-down';
import ThumbsUpIcon from 'lucide-react-native/icons/thumbs-up';
import TicketIcon from 'lucide-react-native/icons/ticket';
import TicketPercentIcon from 'lucide-react-native/icons/ticket-percent';
import TicketsIcon from 'lucide-react-native/icons/tickets';
import TicketsPlaneIcon from 'lucide-react-native/icons/tickets-plane';
import TimerIcon from 'lucide-react-native/icons/timer';
import ToiletIcon from 'lucide-react-native/icons/toilet';
import ToothbrushIcon from 'lucide-react-native/icons/toothbrush';
import ToyBrickIcon from 'lucide-react-native/icons/toy-brick';
import TractorIcon from 'lucide-react-native/icons/tractor';
import TrafficConeIcon from 'lucide-react-native/icons/traffic-cone';
import TrainFrontIcon from 'lucide-react-native/icons/train-front';
import TramFrontIcon from 'lucide-react-native/icons/tram-front';
import TrashIcon from 'lucide-react-native/icons/trash';
import TreeDeciduousIcon from 'lucide-react-native/icons/tree-deciduous';
import TreePalmIcon from 'lucide-react-native/icons/tree-palm';
import TreePineIcon from 'lucide-react-native/icons/tree-pine';
import TreesIcon from 'lucide-react-native/icons/trees';
import TrendingDownIcon from 'lucide-react-native/icons/trending-down';
import TrendingUpIcon from 'lucide-react-native/icons/trending-up';
import TriangleIcon from 'lucide-react-native/icons/triangle';
import TrophyIcon from 'lucide-react-native/icons/trophy';
import TruckIcon from 'lucide-react-native/icons/truck';
import TruckElectricIcon from 'lucide-react-native/icons/truck-electric';
import TubeLotionIcon from 'lucide-react-native/icons/tube-lotion';
import TurkishLiraIcon from 'lucide-react-native/icons/turkish-lira';
import TurtleIcon from 'lucide-react-native/icons/turtle';
import TvIcon from 'lucide-react-native/icons/tv';
import TvMinimalPlayIcon from 'lucide-react-native/icons/tv-minimal-play';
import TypeIcon from 'lucide-react-native/icons/type';
import UmbrellaIcon from 'lucide-react-native/icons/umbrella';
import UniversityIcon from 'lucide-react-native/icons/university';
import UserIcon from 'lucide-react-native/icons/user';
import UserRoundIcon from 'lucide-react-native/icons/user-round';
import UserSearchIcon from 'lucide-react-native/icons/user-search';
import UsersIcon from 'lucide-react-native/icons/users';
import UsersRoundIcon from 'lucide-react-native/icons/users-round';
import UtensilsIcon from 'lucide-react-native/icons/utensils';
import UtensilsCrossedIcon from 'lucide-react-native/icons/utensils-crossed';
import VanIcon from 'lucide-react-native/icons/van';
import VaultIcon from 'lucide-react-native/icons/vault';
import VideoIcon from 'lucide-react-native/icons/video';
import VolleyballIcon from 'lucide-react-native/icons/volleyball';
import Volume2Icon from 'lucide-react-native/icons/volume-2';
import WalletIcon from 'lucide-react-native/icons/wallet';
import WalletCardsIcon from 'lucide-react-native/icons/wallet-cards';
import WalletMinimalIcon from 'lucide-react-native/icons/wallet-minimal';
import WandSparklesIcon from 'lucide-react-native/icons/wand-sparkles';
import WashingMachineIcon from 'lucide-react-native/icons/washing-machine';
import WatchIcon from 'lucide-react-native/icons/watch';
import WavesHorizontalIcon from 'lucide-react-native/icons/waves-horizontal';
import WavesLadderIcon from 'lucide-react-native/icons/waves-ladder';
import WebcamIcon from 'lucide-react-native/icons/webcam';
import WeightIcon from 'lucide-react-native/icons/weight';
import WheatIcon from 'lucide-react-native/icons/wheat';
import WhistleIcon from 'lucide-react-native/icons/whistle';
import WifiIcon from 'lucide-react-native/icons/wifi';
import WindIcon from 'lucide-react-native/icons/wind';
import WineIcon from 'lucide-react-native/icons/wine';
import WorkflowIcon from 'lucide-react-native/icons/workflow';
import WrenchIcon from 'lucide-react-native/icons/wrench';
import ZapIcon from 'lucide-react-native/icons/zap';

/** Every glyph an item icon can resolve to, by Lucide name. */
export const ITEM_GLYPHS = {
  accessibility: AccessibilityIcon,
  activity: ActivityIcon,
  'air-vent': AirVentIcon,
  'alarm-clock': AlarmClockIcon,
  ambulance: AmbulanceIcon,
  anchor: AnchorIcon,
  antenna: AntennaIcon,
  'app-window': AppWindowIcon,
  apple: AppleIcon,
  archive: ArchiveIcon,
  armchair: ArmchairIcon,
  'arrow-left-right': ArrowLeftRightIcon,
  atom: AtomIcon,
  'audio-lines': AudioLinesIcon,
  award: AwardIcon,
  baby: BabyIcon,
  backpack: BackpackIcon,
  'badge-check': BadgeCheckIcon,
  'badge-dollar-sign': BadgeDollarSignIcon,
  'badge-percent': BadgePercentIcon,
  'baggage-claim': BaggageClaimIcon,
  balloon: BalloonIcon,
  banana: BananaIcon,
  bandage: BandageIcon,
  'bangladeshi-taka': BangladeshiTakaIcon,
  banknote: BanknoteIcon,
  'banknote-arrow-down': BanknoteArrowDownIcon,
  'banknote-arrow-up': BanknoteArrowUpIcon,
  barcode: BarcodeIcon,
  bath: BathIcon,
  'battery-charging': BatteryChargingIcon,
  'battery-full': BatteryFullIcon,
  'battery-medium': BatteryMediumIcon,
  bed: BedIcon,
  'bed-double': BedDoubleIcon,
  beef: BeefIcon,
  beer: BeerIcon,
  bell: BellIcon,
  'biceps-flexed': BicepsFlexedIcon,
  bike: BikeIcon,
  binoculars: BinocularsIcon,
  bird: BirdIcon,
  birdhouse: BirdhouseIcon,
  bitcoin: BitcoinIcon,
  blocks: BlocksIcon,
  bluetooth: BluetoothIcon,
  bone: BoneIcon,
  book: BookIcon,
  'book-heart': BookHeartIcon,
  'book-open': BookOpenIcon,
  bookmark: BookmarkIcon,
  'boom-box': BoomBoxIcon,
  bot: BotIcon,
  box: BoxIcon,
  braces: BracesIcon,
  brain: BrainIcon,
  briefcase: BriefcaseIcon,
  'briefcase-business': BriefcaseBusinessIcon,
  'briefcase-medical': BriefcaseMedicalIcon,
  broccoli: BroccoliIcon,
  broom: BroomIcon,
  brush: BrushIcon,
  'brush-cleaning': BrushCleaningIcon,
  bug: BugIcon,
  building: BuildingIcon,
  'building-complex': BuildingComplexIcon,
  bus: BusIcon,
  'bus-front': BusFrontIcon,
  cake: CakeIcon,
  'cake-slice': CakeSliceIcon,
  calculator: CalculatorIcon,
  calendar: CalendarIcon,
  'calendar-check': CalendarCheckIcon,
  'calendar-days': CalendarDaysIcon,
  'calendar-heart': CalendarHeartIcon,
  'calendar-sync': CalendarSyncIcon,
  camera: CameraIcon,
  candy: CandyIcon,
  'candy-cane': CandyCaneIcon,
  captions: CaptionsIcon,
  car: CarIcon,
  'car-battery': CarBatteryIcon,
  'car-front': CarFrontIcon,
  'car-taxi-front': CarTaxiFrontIcon,
  caravan: CaravanIcon,
  carrot: CarrotIcon,
  cast: CastIcon,
  castle: CastleIcon,
  cat: CatIcon,
  'chart-bar': ChartBarIcon,
  'chart-candlestick': ChartCandlestickIcon,
  'chart-column': ChartColumnIcon,
  'chart-line': ChartLineIcon,
  'chart-no-axes-column-increasing': ChartNoAxesColumnIncreasingIcon,
  'chart-pie': ChartPieIcon,
  'chef-hat': ChefHatIcon,
  'chess-knight': ChessKnightIcon,
  church: ChurchIcon,
  cigarette: CigaretteIcon,
  circle: CircleIcon,
  'circle-dollar-sign': CircleDollarSignIcon,
  'circle-parking': CircleParkingIcon,
  'circle-play': CirclePlayIcon,
  citrus: CitrusIcon,
  clapperboard: ClapperboardIcon,
  clipboard: ClipboardIcon,
  'clipboard-list': ClipboardListIcon,
  clock: ClockIcon,
  cloud: CloudIcon,
  'cloud-lightning': CloudLightningIcon,
  'cloud-rain': CloudRainIcon,
  'cloud-snow': CloudSnowIcon,
  'cloud-sun': CloudSunIcon,
  clover: CloverIcon,
  code: CodeIcon,
  'code-xml': CodeXmlIcon,
  coffee: CoffeeIcon,
  cog: CogIcon,
  coins: CoinsIcon,
  compass: CompassIcon,
  component: ComponentIcon,
  'concierge-bell': ConciergeBellIcon,
  construction: ConstructionIcon,
  contact: ContactIcon,
  cookie: CookieIcon,
  'cooking-pot': CookingPotIcon,
  cpu: CpuIcon,
  'credit-card': CreditCardIcon,
  'credit-card-check': CreditCardCheckIcon,
  'credit-card-minus': CreditCardMinusIcon,
  'credit-card-plus': CreditCardPlusIcon,
  'credit-card-reader': CreditCardReaderIcon,
  croissant: CroissantIcon,
  cross: CrossIcon,
  crown: CrownIcon,
  'cup-soda': CupSodaIcon,
  cupcake: CupcakeIcon,
  currency: CurrencyIcon,
  database: DatabaseIcon,
  dessert: DessertIcon,
  diamond: DiamondIcon,
  dices: DicesIcon,
  'disc-3': Disc3Icon,
  dna: DnaIcon,
  dog: DogIcon,
  'dollar-sign': DollarSignIcon,
  donut: DonutIcon,
  'door-open': DoorOpenIcon,
  drama: DramaIcon,
  drill: DrillIcon,
  droplet: DropletIcon,
  droplets: DropletsIcon,
  drum: DrumIcon,
  drumstick: DrumstickIcon,
  dumbbell: DumbbellIcon,
  earth: EarthIcon,
  egg: EggIcon,
  'egg-fried': EggFriedIcon,
  'eighth-notes': EighthNotesIcon,
  euro: EuroIcon,
  'ev-charger': EvChargerIcon,
  eye: EyeIcon,
  'face-grinning': FaceGrinningIcon,
  'face-neutral': FaceNeutralIcon,
  'face-slightly-frowning': FaceSlightlyFrowningIcon,
  'face-slightly-smiling': FaceSlightlySmilingIcon,
  factory: FactoryIcon,
  fan: FanIcon,
  feather: FeatherIcon,
  'ferris-wheel': FerrisWheelIcon,
  'file-spreadsheet': FileSpreadsheetIcon,
  'file-text': FileTextIcon,
  film: FilmIcon,
  'fingerprint-pattern': FingerprintPatternIcon,
  fish: FishIcon,
  'fish-symbol': FishSymbolIcon,
  'fishing-rod': FishingRodIcon,
  flag: FlagIcon,
  flame: FlameIcon,
  'flask-conical': FlaskConicalIcon,
  flower: FlowerIcon,
  'flower-2': Flower2Icon,
  folder: FolderIcon,
  'folder-heart': FolderHeartIcon,
  'folder-sync': FolderSyncIcon,
  footprints: FootprintsIcon,
  frame: FrameIcon,
  fuel: FuelIcon,
  gamepad: GamepadIcon,
  'gamepad-2': Gamepad2Icon,
  'gamepad-directional': GamepadDirectionalIcon,
  gauge: GaugeIcon,
  gavel: GavelIcon,
  gem: GemIcon,
  ghost: GhostIcon,
  gift: GiftIcon,
  'glass-water': GlassWaterIcon,
  glasses: GlassesIcon,
  globe: GlobeIcon,
  goal: GoalIcon,
  'graduation-cap': GraduationCapIcon,
  groceries: GroceriesIcon,
  guitar: GuitarIcon,
  hamburger: HamburgerIcon,
  hammer: HammerIcon,
  'hand-coins': HandCoinsIcon,
  'hand-heart': HandHeartIcon,
  'hand-helping': HandHelpingIcon,
  'hand-platter': HandPlatterIcon,
  handbag: HandbagIcon,
  handshake: HandshakeIcon,
  'hard-drive': HardDriveIcon,
  'hard-hat': HardHatIcon,
  hash: HashIcon,
  'hat-glasses': HatGlassesIcon,
  headphones: HeadphonesIcon,
  headset: HeadsetIcon,
  heart: HeartIcon,
  'heart-handshake': HeartHandshakeIcon,
  'heart-plus': HeartPlusIcon,
  'heart-pulse': HeartPulseIcon,
  heater: HeaterIcon,
  helicopter: HelicopterIcon,
  hexagon: HexagonIcon,
  'hiking-stick': HikingStickIcon,
  hospital: HospitalIcon,
  hotel: HotelIcon,
  hourglass: HourglassIcon,
  house: HouseIcon,
  'house-heart': HouseHeartIcon,
  'house-wifi': HouseWifiIcon,
  houses: HousesIcon,
  'ice-cream-cone': IceCreamConeIcon,
  'id-card': IdCardIcon,
  image: ImageIcon,
  inbox: InboxIcon,
  'indian-rupee': IndianRupeeIcon,
  infinity: InfinityIcon,
  'iv-bag': IvBagIcon,
  'japanese-yen': JapaneseYenIcon,
  joystick: JoystickIcon,
  kanban: KanbanIcon,
  kayak: KayakIcon,
  'kazakh-tenge': KazakhTengeIcon,
  key: KeyIcon,
  'key-round': KeyRoundIcon,
  keyboard: KeyboardIcon,
  lamp: LampIcon,
  'lamp-desk': LampDeskIcon,
  landmark: LandmarkIcon,
  languages: LanguagesIcon,
  laptop: LaptopIcon,
  layers: LayersIcon,
  'layout-grid': LayoutGridIcon,
  'layout-template': LayoutTemplateIcon,
  leaf: LeafIcon,
  'leafy-green': LeafyGreenIcon,
  library: LibraryIcon,
  'life-buoy': LifeBuoyIcon,
  lightbulb: LightbulbIcon,
  link: LinkIcon,
  'link-2': Link2Icon,
  'list-todo': ListTodoIcon,
  lock: LockIcon,
  luggage: LuggageIcon,
  mail: MailIcon,
  'mail-open': MailOpenIcon,
  'mail-pen': MailPenIcon,
  'mail-search': MailSearchIcon,
  mailbox: MailboxIcon,
  map: MapIcon,
  'map-pin': MapPinIcon,
  'map-pin-search': MapPinSearchIcon,
  'map-pinned': MapPinnedIcon,
  martini: MartiniIcon,
  medal: MedalIcon,
  megaphone: MegaphoneIcon,
  'message-circle': MessageCircleIcon,
  'message-circle-heart': MessageCircleHeartIcon,
  'message-circle-more': MessageCircleMoreIcon,
  'message-square-dot': MessageSquareDotIcon,
  'message-square-more': MessageSquareMoreIcon,
  'message-square-text': MessageSquareTextIcon,
  'messages-square': MessagesSquareIcon,
  mic: MicIcon,
  'mic-vocal': MicVocalIcon,
  microchip: MicrochipIcon,
  microscope: MicroscopeIcon,
  microwave: MicrowaveIcon,
  milk: MilkIcon,
  'mirror-round': MirrorRoundIcon,
  monitor: MonitorIcon,
  'monitor-play': MonitorPlayIcon,
  'monitor-smartphone': MonitorSmartphoneIcon,
  moon: MoonIcon,
  mosque: MosqueIcon,
  motorbike: MotorbikeIcon,
  mountain: MountainIcon,
  'mountain-snow': MountainSnowIcon,
  mouse: MouseIcon,
  network: NetworkIcon,
  newspaper: NewspaperIcon,
  notebook: NotebookIcon,
  'notebook-pen': NotebookPenIcon,
  'notebook-tabs': NotebookTabsIcon,
  omega: OmegaIcon,
  origami: OrigamiIcon,
  package: PackageIcon,
  'package-check': PackageCheckIcon,
  'package-open': PackageOpenIcon,
  'paint-bucket': PaintBucketIcon,
  'paint-roller': PaintRollerIcon,
  palette: PaletteIcon,
  panda: PandaIcon,
  'paper-bag': PaperBagIcon,
  paperclip: PaperclipIcon,
  'parking-meter': ParkingMeterIcon,
  'party-popper': PartyPopperIcon,
  'paw-print': PawPrintIcon,
  pen: PenIcon,
  'pen-tool': PenToolIcon,
  pencil: PencilIcon,
  'pencil-ruler': PencilRulerIcon,
  percent: PercentIcon,
  'perfume-bottle': PerfumeBottleIcon,
  'person-standing': PersonStandingIcon,
  'philippine-peso': PhilippinePesoIcon,
  phone: PhoneIcon,
  'phone-call': PhoneCallIcon,
  piano: PianoIcon,
  'piggy-bank': PiggyBankIcon,
  pill: PillIcon,
  'pill-bottle': PillBottleIcon,
  pin: PinIcon,
  pizza: PizzaIcon,
  plane: PlaneIcon,
  'plane-landing': PlaneLandingIcon,
  'plane-takeoff': PlaneTakeoffIcon,
  'plant-pot': PlantPotIcon,
  play: PlayIcon,
  'playing-cards': PlayingCardsIcon,
  plug: PlugIcon,
  'plug-zap': PlugZapIcon,
  podium: PodiumIcon,
  popcorn: PopcornIcon,
  'pound-sterling': PoundSterlingIcon,
  power: PowerIcon,
  presentation: PresentationIcon,
  printer: PrinterIcon,
  puzzle: PuzzleIcon,
  'qr-code': QrCodeIcon,
  rabbit: RabbitIcon,
  radar: RadarIcon,
  radio: RadioIcon,
  rainbow: RainbowIcon,
  receipt: ReceiptIcon,
  'receipt-cent': ReceiptCentIcon,
  'receipt-euro': ReceiptEuroIcon,
  'receipt-text': ReceiptTextIcon,
  'rectangle-ellipsis': RectangleEllipsisIcon,
  recycle: RecycleIcon,
  'refresh-ccw': RefreshCcwIcon,
  refrigerator: RefrigeratorIcon,
  ribbon: RibbonIcon,
  road: RoadIcon,
  rocket: RocketIcon,
  'roller-coaster': RollerCoasterIcon,
  rose: RoseIcon,
  route: RouteIcon,
  router: RouterIcon,
  rss: RssIcon,
  'rugby-ball': RugbyBallIcon,
  'russian-ruble': RussianRubleIcon,
  sailboat: SailboatIcon,
  salad: SaladIcon,
  sandwich: SandwichIcon,
  'satellite-dish': SatelliteDishIcon,
  'saudi-riyal': SaudiRiyalIcon,
  scale: ScaleIcon,
  'scan-barcode': ScanBarcodeIcon,
  school: SchoolIcon,
  scissors: ScissorsIcon,
  'scissors-line-dashed': ScissorsLineDashedIcon,
  scooter: ScooterIcon,
  search: SearchIcon,
  send: SendIcon,
  server: ServerIcon,
  'settings-2': Settings2Icon,
  shapes: ShapesIcon,
  'share-2': Share2Icon,
  shell: ShellIcon,
  shield: ShieldIcon,
  'shield-check': ShieldCheckIcon,
  'shield-house': ShieldHouseIcon,
  'shield-keyhole': ShieldKeyholeIcon,
  'shield-plus': ShieldPlusIcon,
  'shield-user': ShieldUserIcon,
  ship: ShipIcon,
  shirt: ShirtIcon,
  'shopping-bag': ShoppingBagIcon,
  'shopping-basket': ShoppingBasketIcon,
  'shopping-cart': ShoppingCartIcon,
  shovel: ShovelIcon,
  'shower-head': ShowerHeadIcon,
  sigma: SigmaIcon,
  signpost: SignpostIcon,
  'sliders-horizontal': SlidersHorizontalIcon,
  smartphone: SmartphoneIcon,
  'smartphone-charging': SmartphoneChargingIcon,
  snowflake: SnowflakeIcon,
  'soap-dispenser-droplet': SoapDispenserDropletIcon,
  sofa: SofaIcon,
  'solar-panel': SolarPanelIcon,
  soup: SoupIcon,
  sparkles: SparklesIcon,
  speaker: SpeakerIcon,
  spline: SplineIcon,
  'sport-shoe': SportShoeIcon,
  'spray-can': SprayCanIcon,
  sprout: SproutIcon,
  square: SquareIcon,
  'square-code': SquareCodeIcon,
  'square-pen': SquarePenIcon,
  squirrel: SquirrelIcon,
  star: StarIcon,
  stethoscope: StethoscopeIcon,
  'sticky-note': StickyNoteIcon,
  store: StoreIcon,
  sun: SunIcon,
  sunset: SunsetIcon,
  'swatch-book': SwatchBookIcon,
  'swiss-franc': SwissFrancIcon,
  swords: SwordsIcon,
  syringe: SyringeIcon,
  tablet: TabletIcon,
  'tablet-smartphone': TabletSmartphoneIcon,
  tablets: TabletsIcon,
  tag: TagIcon,
  tags: TagsIcon,
  target: TargetIcon,
  telescope: TelescopeIcon,
  tent: TentIcon,
  'tent-tree': TentTreeIcon,
  terminal: TerminalIcon,
  'text-align-center': TextAlignCenterIcon,
  'text-align-end': TextAlignEndIcon,
  'text-align-justify-center': TextAlignJustifyCenterIcon,
  'text-align-start': TextAlignStartIcon,
  theater: TheaterIcon,
  thermometer: ThermometerIcon,
  'thumbs-down': ThumbsDownIcon,
  'thumbs-up': ThumbsUpIcon,
  ticket: TicketIcon,
  'ticket-percent': TicketPercentIcon,
  tickets: TicketsIcon,
  'tickets-plane': TicketsPlaneIcon,
  timer: TimerIcon,
  toilet: ToiletIcon,
  toothbrush: ToothbrushIcon,
  'toy-brick': ToyBrickIcon,
  tractor: TractorIcon,
  'traffic-cone': TrafficConeIcon,
  'train-front': TrainFrontIcon,
  'tram-front': TramFrontIcon,
  trash: TrashIcon,
  'tree-deciduous': TreeDeciduousIcon,
  'tree-palm': TreePalmIcon,
  'tree-pine': TreePineIcon,
  trees: TreesIcon,
  'trending-down': TrendingDownIcon,
  'trending-up': TrendingUpIcon,
  triangle: TriangleIcon,
  trophy: TrophyIcon,
  truck: TruckIcon,
  'truck-electric': TruckElectricIcon,
  'tube-lotion': TubeLotionIcon,
  'turkish-lira': TurkishLiraIcon,
  turtle: TurtleIcon,
  tv: TvIcon,
  'tv-minimal-play': TvMinimalPlayIcon,
  type: TypeIcon,
  umbrella: UmbrellaIcon,
  university: UniversityIcon,
  user: UserIcon,
  'user-round': UserRoundIcon,
  'user-search': UserSearchIcon,
  users: UsersIcon,
  'users-round': UsersRoundIcon,
  utensils: UtensilsIcon,
  'utensils-crossed': UtensilsCrossedIcon,
  van: VanIcon,
  vault: VaultIcon,
  video: VideoIcon,
  volleyball: VolleyballIcon,
  'volume-2': Volume2Icon,
  wallet: WalletIcon,
  'wallet-cards': WalletCardsIcon,
  'wallet-minimal': WalletMinimalIcon,
  'wand-sparkles': WandSparklesIcon,
  'washing-machine': WashingMachineIcon,
  watch: WatchIcon,
  'waves-horizontal': WavesHorizontalIcon,
  'waves-ladder': WavesLadderIcon,
  webcam: WebcamIcon,
  weight: WeightIcon,
  wheat: WheatIcon,
  whistle: WhistleIcon,
  wifi: WifiIcon,
  wind: WindIcon,
  wine: WineIcon,
  workflow: WorkflowIcon,
  wrench: WrenchIcon,
  zap: ZapIcon,
} as const satisfies Record<string, LucideIcon>;

export type ItemGlyphName = keyof typeof ITEM_GLYPHS;

/** Prefix of the Fern-only icon values: `lucide:<glyph>`. */
export const LUCIDE_ICON_PREFIX = 'lucide:';

/** Kotlin `ic_custom_<name>_<size>` icons (the "Classic" picker section, plus ada/btc/doge/eth/xrp/transfer). */
export const CUSTOM_ICON_GLYPHS: Readonly<Record<string, ItemGlyphName>> = {
  account: 'wallet',
  ada: 'coins',
  atom: 'atom',
  bank: 'landmark',
  bills: 'receipt',
  birthday: 'cake',
  btc: 'bitcoin',
  calculator: 'calculator',
  calendar: 'calendar',
  camera: 'camera',
  cash: 'banknote',
  category: 'shapes',
  chemistry: 'flask-conical',
  clothes: 'shirt',
  clothes2: 'sport-shoe',
  coffee: 'coffee',
  connect: 'link',
  crown: 'crown',
  diamond: 'gem',
  dna: 'dna',
  doctor: 'stethoscope',
  document: 'file-text',
  doge: 'dog',
  drink: 'martini',
  education: 'graduation-cap',
  eth: 'diamond',
  family: 'house-heart',
  farmacy: 'pill',
  fingerprint: 'fingerprint-pattern',
  fishfood: 'fish',
  fitness: 'dumbbell',
  food2: 'hamburger',
  fooddrink: 'utensils',
  furniture: 'sofa',
  gambling: 'dices',
  game: 'gamepad-2',
  gears: 'cog',
  gift: 'gift',
  groceries: 'shopping-basket',
  hairdresser: 'scissors',
  health: 'heart-pulse',
  hike: 'mountain',
  house: 'house',
  insurance: 'shield-check',
  label: 'tag',
  leaf: 'leaf',
  loan: 'hand-coins',
  location: 'map-pin',
  makeup: 'perfume-bottle',
  music: 'eighth-notes',
  notice: 'megaphone',
  orderfood: 'motorbike',
  orderfood2: 'paper-bag',
  palette: 'palette',
  people: 'users',
  pet: 'paw-print',
  plant: 'plant-pot',
  programming: 'code-xml',
  relationship: 'heart',
  restaurant: 'utensils-crossed',
  revolut: 'credit-card',
  rocket: 'rocket',
  safe: 'vault',
  sail: 'sailboat',
  selfdevelopment: 'brain',
  server: 'server',
  shopping: 'shopping-bag',
  shopping2: 'shopping-cart',
  sports: 'volleyball',
  star: 'star',
  stats: 'chart-column',
  tools: 'wrench',
  transfer: 'arrow-left-right',
  transport: 'bus',
  travel: 'plane',
  trees: 'trees',
  vehicle: 'car',
  work: 'briefcase',
  xrp: 'currency',
  zeus: 'zap',
};

/** Kotlin picker "new format" drawables (`ic_vue_<section>_<name>`). Brand and crypto logos → generic glyphs. */
export const VUE_ICON_GLYPHS: Readonly<Record<string, ItemGlyphName>> = {
  ic_vue_brands_android: 'smartphone',
  ic_vue_brands_apple: 'apple',
  ic_vue_brands_be: 'pen-tool',
  ic_vue_brands_blogger: 'rss',
  ic_vue_brands_bootsrap: 'layout-grid',
  ic_vue_brands_dribbble: 'volleyball',
  ic_vue_brands_drive: 'hard-drive',
  ic_vue_brands_dropbox: 'box',
  ic_vue_brands_facebook: 'thumbs-up',
  ic_vue_brands_figma: 'frame',
  ic_vue_brands_framer: 'layout-template',
  ic_vue_brands_google: 'search',
  ic_vue_brands_google_play: 'play',
  ic_vue_brands_html3: 'code',
  ic_vue_brands_html5: 'code-xml',
  ic_vue_brands_illustrator: 'pen-tool',
  ic_vue_brands_js: 'braces',
  ic_vue_brands_messenger: 'message-circle',
  ic_vue_brands_ok: 'users-round',
  ic_vue_brands_paypal: 'badge-dollar-sign',
  ic_vue_brands_photoshop: 'image',
  ic_vue_brands_python: 'terminal',
  ic_vue_brands_slack: 'hash',
  ic_vue_brands_snapchat: 'ghost',
  ic_vue_brands_spotify: 'audio-lines',
  ic_vue_brands_trello: 'kanban',
  ic_vue_brands_triangle: 'triangle',
  ic_vue_brands_twitch: 'monitor-play',
  ic_vue_brands_ui8: 'layers',
  ic_vue_brands_vuesax: 'component',
  ic_vue_brands_whatsapp: 'message-circle-more',
  ic_vue_brands_windows: 'app-window',
  ic_vue_brands_xd: 'square-pen',
  ic_vue_brands_xiaomi: 'tablet-smartphone',
  ic_vue_brands_youtube: 'tv-minimal-play',
  ic_vue_brands_zoom: 'video',
  ic_vue_building_bank: 'landmark',
  ic_vue_building_building: 'building',
  ic_vue_building_building1: 'hotel',
  ic_vue_building_buildings: 'building-complex',
  ic_vue_building_courthouse: 'scale',
  ic_vue_building_hospital: 'hospital',
  ic_vue_building_house: 'house',
  ic_vue_chart_chart: 'chart-bar',
  ic_vue_chart_diagram: 'chart-pie',
  ic_vue_chart_graph: 'chart-line',
  ic_vue_chart_status_up: 'chart-no-axes-column-increasing',
  ic_vue_chart_trend_up: 'trending-up',
  ic_vue_crypto_aave: 'coins',
  ic_vue_crypto_ankr: 'coins',
  ic_vue_crypto_augur: 'coins',
  ic_vue_crypto_autonio: 'coins',
  ic_vue_crypto_avalanche: 'coins',
  ic_vue_crypto_binance_coin: 'coins',
  ic_vue_crypto_binance_usd: 'circle-dollar-sign',
  ic_vue_crypto_bitcoin: 'bitcoin',
  ic_vue_crypto_cardano: 'coins',
  ic_vue_crypto_celo: 'coins',
  ic_vue_crypto_celsius_: 'coins',
  ic_vue_crypto_chainlink: 'coins',
  ic_vue_crypto_civic: 'coins',
  ic_vue_crypto_dai: 'circle-dollar-sign',
  ic_vue_crypto_dash: 'coins',
  ic_vue_crypto_decred: 'coins',
  ic_vue_crypto_dent: 'coins',
  ic_vue_crypto_educare: 'coins',
  ic_vue_crypto_emercoin: 'coins',
  ic_vue_crypto_enjin_coin: 'coins',
  ic_vue_crypto_eos: 'coins',
  ic_vue_crypto_ethereum: 'diamond',
  ic_vue_crypto_ethereum_classic: 'diamond',
  ic_vue_crypto_ftx_token: 'coins',
  ic_vue_crypto_graph: 'coins',
  ic_vue_crypto_harmony: 'coins',
  ic_vue_crypto_hedera_hashgraph: 'coins',
  ic_vue_crypto_hex: 'coins',
  ic_vue_crypto_huobi_token: 'coins',
  ic_vue_crypto_icon: 'coins',
  ic_vue_crypto_iost: 'coins',
  ic_vue_crypto_kyber_network: 'coins',
  ic_vue_crypto_litecoin: 'coins',
  ic_vue_crypto_maker: 'coins',
  ic_vue_crypto_monero: 'coins',
  ic_vue_crypto_nebulas: 'coins',
  ic_vue_crypto_nem: 'coins',
  ic_vue_crypto_nexo: 'coins',
  ic_vue_crypto_ocean_protocol: 'coins',
  ic_vue_crypto_okb: 'coins',
  ic_vue_crypto_ontology: 'coins',
  ic_vue_crypto_polkadot: 'coins',
  ic_vue_crypto_polygon: 'coins',
  ic_vue_crypto_polyswarm: 'coins',
  ic_vue_crypto_quant: 'coins',
  ic_vue_crypto_siacoin: 'coins',
  ic_vue_crypto_solana: 'coins',
  ic_vue_crypto_stacks: 'coins',
  ic_vue_crypto_stellar: 'coins',
  ic_vue_crypto_tenx: 'coins',
  ic_vue_crypto_tether: 'circle-dollar-sign',
  ic_vue_crypto_theta: 'coins',
  ic_vue_crypto_thorchain: 'coins',
  ic_vue_crypto_trontron: 'coins',
  ic_vue_crypto_usd_coin: 'circle-dollar-sign',
  ic_vue_crypto_velas: 'coins',
  ic_vue_crypto_vibe: 'coins',
  ic_vue_crypto_wanchain: 'coins',
  ic_vue_crypto_wing: 'coins',
  ic_vue_crypto_xrp: 'currency',
  ic_vue_crypto_zel: 'coins',
  ic_vue_delivery_box: 'box',
  ic_vue_delivery_box1: 'package-open',
  ic_vue_delivery_package: 'package',
  ic_vue_delivery_receive: 'package-check',
  ic_vue_delivery_truck: 'truck',
  ic_vue_design_bezier: 'spline',
  ic_vue_design_brush: 'brush',
  ic_vue_design_color_swatch: 'swatch-book',
  ic_vue_design_magicpen: 'wand-sparkles',
  ic_vue_design_roller: 'paint-roller',
  ic_vue_design_scissors: 'scissors-line-dashed',
  ic_vue_design_tool_pen: 'pen-tool',
  ic_vue_dev_arrow: 'code',
  ic_vue_dev_code: 'square-code',
  ic_vue_dev_data: 'database',
  ic_vue_dev_hashtag: 'hash',
  ic_vue_dev_hierarchy: 'network',
  ic_vue_dev_relation: 'workflow',
  ic_vue_edu_award: 'award',
  ic_vue_edu_book: 'book',
  ic_vue_edu_bookmark: 'bookmark',
  ic_vue_edu_briefcase: 'briefcase-business',
  ic_vue_edu_calculator: 'calculator',
  ic_vue_edu_glass: 'glasses',
  ic_vue_edu_graduate_cap: 'graduation-cap',
  ic_vue_edu_magazine: 'newspaper',
  ic_vue_edu_note: 'notebook',
  ic_vue_edu_omega: 'omega',
  ic_vue_edu_pen: 'pen',
  ic_vue_edu_planer: 'notebook-tabs',
  ic_vue_edu_ruler_pen: 'pencil-ruler',
  ic_vue_edu_telescope: 'telescope',
  ic_vue_edu_todo: 'list-todo',
  ic_vue_files_folder: 'folder',
  ic_vue_files_folder_cloud: 'folder-sync',
  ic_vue_files_folder_favorite: 'folder-heart',
  ic_vue_location_discover: 'compass',
  ic_vue_location_global: 'globe',
  ic_vue_location_global_edit: 'earth',
  ic_vue_location_global_search: 'map-pin-search',
  ic_vue_location_location: 'map-pin',
  ic_vue_location_map: 'map',
  ic_vue_location_map1: 'map-pinned',
  ic_vue_location_radar: 'radar',
  ic_vue_location_routing: 'route',
  ic_vue_main_archive: 'archive',
  ic_vue_main_battery_charging: 'battery-charging',
  ic_vue_main_battery_half: 'battery-medium',
  ic_vue_main_broom: 'broom',
  ic_vue_main_cake: 'cake-slice',
  ic_vue_main_calendar: 'calendar-days',
  ic_vue_main_clock: 'clock',
  ic_vue_main_coffee: 'coffee',
  ic_vue_main_crown: 'crown',
  ic_vue_main_cup: 'trophy',
  ic_vue_main_emoji_happy: 'face-grinning',
  ic_vue_main_emoji_normal: 'face-neutral',
  ic_vue_main_emoji_sad: 'face-slightly-frowning',
  ic_vue_main_flash: 'zap',
  ic_vue_main_gift: 'gift',
  ic_vue_main_glass: 'glass-water',
  ic_vue_main_home: 'house',
  ic_vue_main_home_safe: 'shield-house',
  ic_vue_main_home_wifi: 'house-wifi',
  ic_vue_main_judge: 'gavel',
  ic_vue_main_lamp: 'lamp',
  ic_vue_main_lamp_charge: 'lightbulb',
  ic_vue_main_lifebuoy: 'life-buoy',
  ic_vue_main_milk: 'milk',
  ic_vue_main_notification: 'bell',
  ic_vue_main_pet: 'cat',
  ic_vue_main_reserve: 'concierge-bell',
  ic_vue_main_send: 'send',
  ic_vue_main_share: 'share-2',
  ic_vue_main_signpost: 'signpost',
  ic_vue_main_sport: 'volleyball',
  ic_vue_main_timer: 'timer',
  ic_vue_main_trash: 'trash',
  ic_vue_main_tree: 'tree-pine',
  ic_vue_media_camera: 'video',
  ic_vue_media_film: 'film',
  ic_vue_media_film_play: 'clapperboard',
  ic_vue_media_image: 'image',
  ic_vue_media_microphone: 'mic',
  ic_vue_media_mountains: 'mountain-snow',
  ic_vue_media_music: 'eighth-notes',
  ic_vue_media_photocamera: 'camera',
  ic_vue_media_play: 'circle-play',
  ic_vue_media_scissors: 'scissors',
  ic_vue_media_screenmirroring: 'cast',
  ic_vue_media_setting: 'sliders-horizontal',
  ic_vue_media_speaker: 'volume-2',
  ic_vue_media_subtitle: 'captions',
  ic_vue_media_voice: 'audio-lines',
  ic_vue_messages_device_msg: 'message-square-more',
  ic_vue_messages_direct: 'inbox',
  ic_vue_messages_edit: 'mail-pen',
  ic_vue_messages_letter: 'mail',
  ic_vue_messages_msg: 'message-circle',
  ic_vue_messages_msg_favorite: 'message-circle-heart',
  ic_vue_messages_msg_notification: 'message-square-dot',
  ic_vue_messages_msg_search: 'mail-search',
  ic_vue_messages_msg_text: 'message-square-text',
  ic_vue_messages_msgs: 'messages-square',
  ic_vue_money_archive: 'piggy-bank',
  ic_vue_money_bitcoin_refresh: 'bitcoin',
  ic_vue_money_buy_bitcoin: 'bitcoin',
  ic_vue_money_buy_crypto: 'coins',
  ic_vue_money_card: 'credit-card',
  ic_vue_money_card_bitcoin: 'credit-card',
  ic_vue_money_card_coin: 'credit-card',
  ic_vue_money_card_receive: 'credit-card-plus',
  ic_vue_money_card_send: 'credit-card-minus',
  ic_vue_money_coins: 'coins',
  ic_vue_money_discount: 'badge-percent',
  ic_vue_money_dollar: 'dollar-sign',
  ic_vue_money_math: 'sigma',
  ic_vue_money_percentage: 'percent',
  ic_vue_money_receipt_discount: 'receipt-cent',
  ic_vue_money_receipt_empty: 'receipt',
  ic_vue_money_receipt_items: 'receipt-text',
  ic_vue_money_recive: 'banknote-arrow-down',
  ic_vue_money_security_card: 'credit-card-check',
  ic_vue_money_send: 'banknote-arrow-up',
  ic_vue_money_tag: 'tags',
  ic_vue_money_ticket: 'ticket',
  ic_vue_money_ticket_discount: 'ticket-percent',
  ic_vue_money_ticket_star: 'tickets',
  ic_vue_money_transfer: 'arrow-left-right',
  ic_vue_money_wallet: 'wallet',
  ic_vue_money_wallet_cards: 'wallet-cards',
  ic_vue_money_wallet_empty: 'wallet-minimal',
  ic_vue_money_wallet_money: 'banknote',
  ic_vue_pc_bluetooth: 'bluetooth',
  ic_vue_pc_charging: 'plug-zap',
  ic_vue_pc_cpu: 'cpu',
  ic_vue_pc_game: 'gamepad',
  ic_vue_pc_gameboy: 'gamepad-directional',
  ic_vue_pc_headphone: 'headphones',
  ic_vue_pc_monitor: 'monitor',
  ic_vue_pc_phone: 'smartphone',
  ic_vue_pc_phone_call: 'phone-call',
  ic_vue_pc_printer: 'printer',
  ic_vue_pc_setting: 'settings-2',
  ic_vue_pc_speaker: 'speaker',
  ic_vue_pc_watch: 'watch',
  ic_vue_pc_wifi: 'wifi',
  ic_vue_people_2persons: 'users',
  ic_vue_people_people: 'users-round',
  ic_vue_people_person: 'user',
  ic_vue_people_person_search: 'user-search',
  ic_vue_people_person_tag: 'contact',
  ic_vue_security_alarm: 'alarm-clock',
  ic_vue_security_eye: 'eye',
  ic_vue_security_key: 'key',
  ic_vue_security_lock: 'lock',
  ic_vue_security_password: 'rectangle-ellipsis',
  ic_vue_security_radar: 'radar',
  ic_vue_security_shield: 'shield',
  ic_vue_security_shield_person: 'shield-user',
  ic_vue_security_shield_security: 'shield-keyhole',
  ic_vue_shop_bag: 'shopping-bag',
  ic_vue_shop_bag1: 'handbag',
  ic_vue_shop_barcode: 'barcode',
  ic_vue_shop_cart: 'shopping-cart',
  ic_vue_shop_shop: 'store',
  ic_vue_support_dislike: 'thumbs-down',
  ic_vue_support_heart: 'heart',
  ic_vue_support_like: 'thumbs-up',
  ic_vue_support_like_dislike: 'thumbs-up',
  ic_vue_support_medal: 'medal',
  ic_vue_support_smileys: 'face-slightly-smiling',
  ic_vue_support_star: 'star',
  ic_vue_transport_airplane: 'plane-takeoff',
  ic_vue_transport_bus: 'bus-front',
  ic_vue_transport_car: 'car-front',
  ic_vue_transport_car_wash: 'droplets',
  ic_vue_transport_gas: 'fuel',
  ic_vue_transport_ship: 'ship',
  ic_vue_transport_train: 'train-front',
  ic_vue_type_link: 'link',
  ic_vue_type_link2: 'link-2',
  ic_vue_type_paperclip: 'paperclip',
  ic_vue_type_text: 'type',
  ic_vue_type_textalign_center: 'text-align-center',
  ic_vue_type_textalign_justifycenter: 'text-align-justify-center',
  ic_vue_type_textalign_left: 'text-align-start',
  ic_vue_type_textalign_right: 'text-align-end',
  ic_vue_type_translate: 'languages',
  ic_vue_weather_cloud: 'cloud',
  ic_vue_weather_cold: 'snowflake',
  ic_vue_weather_drop: 'droplet',
  ic_vue_weather_flash: 'cloud-lightning',
  ic_vue_weather_moon: 'moon',
  ic_vue_weather_sun: 'sun',
  ic_vue_weather_wind: 'wind',
};

const has = <T extends object>(map: T, key: string): key is Extract<keyof T, string> => Object.hasOwn(map, key);

/**
 * The glyph name of a stored icon value: a classic name (normalized like Kotlin `getCustomIconId`: spaces removed,
 * lower case) or `lucide:<glyph>`. Null for null and unknown values (the caller draws its fallback).
 */
export function itemGlyphName(iconName: string | null): ItemGlyphName | null {
  if (iconName == null) return null;
  const name = iconName.replaceAll(' ', '').trim().toLowerCase();
  if (name.startsWith(LUCIDE_ICON_PREFIX)) {
    const glyph = name.slice(LUCIDE_ICON_PREFIX.length);
    return has(ITEM_GLYPHS, glyph) ? glyph : null;
  }
  if (has(CUSTOM_ICON_GLYPHS, name)) return CUSTOM_ICON_GLYPHS[name]!;
  if (has(VUE_ICON_GLYPHS, name)) return VUE_ICON_GLYPHS[name]!;
  return null;
}

/** The Lucide component of a stored icon value (see `itemGlyphName`), null when unknown. */
export function itemIconGlyph(iconName: string | null): LucideIcon | null {
  const glyph = itemGlyphName(iconName);
  return glyph == null ? null : ITEM_GLYPHS[glyph];
}
