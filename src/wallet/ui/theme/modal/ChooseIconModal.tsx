import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { LazyColumn, type LazyListScope } from '@ivy/compose/foundation/lazy';
import { LocalView } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape, type Color } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { DividerW } from '@ivy/design/l1_buildingBlocks/Dividers';
import { IvyText } from '@ivy/design/l1_buildingBlocks/IvyText';
import { SpacerHor, SpacerVer } from '@ivy/design/l1_buildingBlocks/Spacers';
import '@ivy/design/utils/Compose';
import { toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { UUID } from '@ivy/kotlin/UUID';
import { onScreenStart } from '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { R } from '@ivy/R';
import { dynamicContrast } from '@ivy/wallet/ui/theme/IvyColors';
import { ItemIconS } from '@ivy/wallet/ui/theme/components/ItemIcon';
import { IvyModal } from './IvyModal';
import { ModalSave, ModalTitle } from './IvyModalComponents';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
const ICON_PICKER_ICONS_PER_ROW = 5;

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const ChooseIconModal = overlayComposable(function ChooseIconModal({
  visible,
  initialIcon,
  color,

  id = UUID.randomUUID(),

  dismiss,
  onIconChosen,
}: {
  visible: boolean;
  initialIcon: string | null;
  color: Color;

  id?: UUID;

  dismiss: () => void;
  onIconChosen: (icon: string | null) => void;
}) {
  const selectedIcon = remember(() => mutableStateOf(initialIcon), [id]);

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      scrollState={null}
      includeActionsRowPadding={false}
      PrimaryAction={() => (
        <ModalSave
          modifier={Modifier.testTag('choose_icon_save')}
          onClick={() => {
            onIconChosen(selectedIcon.value);
            dismiss();
          }}
        />
      )}
    >
      <ChooseIconModalContent
        selectedIcon={selectedIcon.value}
        color={color}
        onIconSelected={(it) => {
          selectedIcon.value = it;
        }}
      />
    </IvyModal>
  );
});

/** NOTE(port): the Kotlin content lambda, extracted because it uses `onScreenStart` (rules of hooks). */
const ChooseIconModalContent = composable(function ChooseIconModalContent({
  selectedIcon,
  color,
  onIconSelected,
}: {
  selectedIcon: string | null;
  color: Color;
  onIconSelected: (icon: string) => void;
}) {
  const view = LocalView.current;
  onScreenStart(() => {
    hideKeyboard(view);
  });

  return (
    <LazyColumn modifier={Modifier.fillMaxSize()}>
      {(scope) => {
        scope.item(() => (
          <>
            <Spacer modifier={Modifier.height(32)} />

            <ModalTitle text={stringResource(R.string.choose_icon)} />

            <Spacer modifier={Modifier.height(4)} />
          </>
        ));

        icons(scope, selectedIcon, color, (it) => {
          onIconSelected(it);
        });

        scope.item(() => <Spacer modifier={Modifier.height(160)} />);
      }}
    </LazyColumn>
  );
});

function icons(
  self: LazyListScope,
  selectedIcon: string | null,
  color: Color,

  onIconSelected: (icon: string) => void,
): void {
  const icons = ivyIcons();

  iconsR(self, {
    icons: icons,
    iconsPerRow: ICON_PICKER_ICONS_PER_ROW,
    selectedIcon: selectedIcon,
    color: color,
    onIconSelected: onIconSelected,
  });
}

/** NOTE(port): Kotlin `tailrec` — plain recursion here (the icon list is a few hundred items deep). */
function iconsR(
  self: LazyListScope,
  {
    icons,
    rowAcc = [],

    iconsPerRow,
    selectedIcon,
    color,

    onIconSelected,
  }: {
    icons: readonly (IconPickerSection | string)[];
    rowAcc?: readonly string[];

    iconsPerRow: number;
    selectedIcon: string | null;
    color: Color;

    onIconSelected: (icon: string) => void;
  },
): void {
  if (icons.length > 0) {
    // recurse

    const currentItem = icons[0];
    if (typeof currentItem !== 'string') {
      // is IconPickerSection
      addIconsRowIfNotEmpty(self, {
        rowAcc: rowAcc,
        selectedIcon: selectedIcon,
        color: color,
        onIconSelected: onIconSelected,
      });

      self.item(() => <Section title={currentItem.title} />);

      // RECURSE
      iconsR(self, {
        icons: icons.slice(1),
        rowAcc: [],

        iconsPerRow: iconsPerRow,
        selectedIcon: selectedIcon,
        color: color,
        onIconSelected: onIconSelected,
      });
    } else {
      // icon

      if (rowAcc.length === iconsPerRow) {
        // recurse and reset acc

        addIconsRowIfNotEmpty(self, {
          rowAcc: rowAcc,
          selectedIcon: selectedIcon,
          color: color,
          onIconSelected: onIconSelected,
        });

        // RECURSE
        // NOTE(port): like Kotlin, the current icon is dropped here (it is neither added to the new row nor kept).
        iconsR(self, {
          icons: icons.slice(1),
          rowAcc: [],

          iconsPerRow: iconsPerRow,
          selectedIcon: selectedIcon,
          color: color,
          onIconSelected: onIconSelected,
        });
      } else {
        // recurse by filling acc

        // RECURSE
        iconsR(self, {
          icons: icons.slice(1),
          rowAcc: [...rowAcc, currentItem],

          iconsPerRow: iconsPerRow,
          selectedIcon: selectedIcon,
          color: color,
          onIconSelected: onIconSelected,
        });
      }
    }
  } else {
    // end recursion
    addIconsRowIfNotEmpty(self, {
      rowAcc: rowAcc,
      selectedIcon: selectedIcon,
      color: color,
      onIconSelected: onIconSelected,
    });
  }
}

function addIconsRowIfNotEmpty(
  self: LazyListScope,
  {
    rowAcc: rowAccParam,

    selectedIcon,
    color,

    onIconSelected,
  }: {
    rowAcc: readonly string[];

    selectedIcon: string | null;
    color: Color;

    onIconSelected: (icon: string) => void;
  },
): void {
  const rowAcc = toImmutableList(rowAccParam);

  if (rowAcc.length > 0) {
    self.item(() => (
      <>
        <IconsRow
          icons={rowAcc}
          selectedIcon={selectedIcon}
          color={color}
          onIconSelected={(it) => {
            onIconSelected(it);
          }}
        />

        <Spacer modifier={Modifier.height(16)} />
      </>
    ));
  }
}

const IconsRow = composable(function IconsRow({
  icons,
  selectedIcon,
  color,

  onIconSelected,
}: {
  icons: ImmutableList<string>;
  selectedIcon: string | null;
  color: Color;

  onIconSelected: (icon: string) => void;
}) {
  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(24)} />

      {icons.map((icon, index) => (
        <IconsRowItem
          key={`${index}:${icon}`}
          icon={icon}
          selected={selectedIcon === icon}
          color={color}
          weightedSpacer={index < icons.length - 1 && icons.length >= 5}
          onClick={() => {
            onIconSelected(icon);
          }}
        />
      ))}

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

/** NOTE(port): the body of the Kotlin `for ((index, icon) in icons.withIndex())` loop in `IconsRow`. */
function IconsRowItem({
  icon,
  selected,
  color,
  weightedSpacer,
  onClick,
}: {
  icon: string;
  selected: boolean;
  color: Color;
  weightedSpacer: boolean;
  onClick: () => void;
}) {
  return (
    <>
      <Icon icon={icon} selected={selected} color={color} onClick={onClick} />

      {weightedSpacer ? <Spacer modifier={Modifier.weight(1)} /> : <Spacer modifier={Modifier.width(20)} />}
    </>
  );
}

const Icon = composable(function Icon({
  icon,
  selected,
  color,

  onClick,
}: {
  icon: string;
  selected: boolean;
  color: Color;

  onClick: () => void;
}) {
  return (
    <ItemIconS
      modifier={Modifier.clip(CircleShape)
        .border(2, selected ? color : UI.colors.medium, CircleShape)
        .thenIf(selected, (m) => m.background(color, CircleShape))
        .clickable(() => {
          onClick();
        })
        .padding(8)
        .testTag(icon)}
      iconName={icon}
      tint={selected ? dynamicContrast(color) : UI.colors.mediumInverse}
    />
  );
});

const Section = composable(function Section({ title }: { title: string }) {
  return (
    <>
      <SpacerVer height={20} />

      <Row modifier={Modifier.fillMaxWidth()} verticalAlignment={Alignment.CenterVertically}>
        <DividerW />

        <SpacerHor width={16} />

        <IvyText
          text={title}
          typo={UI.typo.b1.style({
            color: UI.colors.pureInverse,
          })}
        />

        <SpacerHor width={16} />

        <DividerW />
      </Row>

      <SpacerVer height={20} />
    </>
  );
});

// @Preview ChooseIconModal omitted

export interface IconPickerSection {
  readonly title: string;
}

export function IconPickerSection(p: IconPickerSection): IconPickerSection {
  return p;
}

// NOTE(port): Kotlin `List<Any>` — the items are either `IconPickerSection`s or icon names.
export function ivyIcons(): (IconPickerSection | string)[] {
  return [
    IconPickerSection({ title: 'Ivy' }),
    'account',
    'category',
    'cash',
    'bank',
    'revolut',
    'clothes2',
    'clothes',
    'family',
    'star',
    'education',
    'fitness',
    'loan',
    'orderfood',
    'orderfood2',
    'pet',
    'restaurant',
    'selfdevelopment',
    'work',
    'vehicle',
    'atom',
    'bills',
    'birthday',
    'calculator',
    'camera',
    'chemistry',
    'coffee',
    'connect',
    'dna',
    'doctor',
    'document',
    'drink',
    'farmacy',
    'fingerprint',
    'fishfood',
    'food2',
    'fooddrink',
    'furniture',
    'gambling',
    'game',
    'gears',
    'gift',
    'groceries',
    'hairdresser',
    'health',
    'hike',
    'house',
    'insurance',
    'label',
    'leaf',
    'location',
    'makeup',
    'music',
    'notice',
    'people',
    'plant',
    'programming',
    'relationship',
    'rocket',
    'safe',
    'sail',
    'server',
    'shopping2',
    'shopping',
    'sports',
    'stats',
    'tools',
    'transport',
    'travel',
    'trees',
    'zeus',
    'calendar',
    'crown',
    'diamond',
    'palette',
    IconPickerSection({ title: 'Brands' }),
    'ic_vue_brands_triangle',
    'ic_vue_brands_trello',
    'ic_vue_brands_html5',
    'ic_vue_brands_spotify',
    'ic_vue_brands_bootsrap',
    'ic_vue_brands_dribbble',
    'ic_vue_brands_google_play',
    'ic_vue_brands_dropbox',
    'ic_vue_brands_js',
    'ic_vue_brands_drive',
    'ic_vue_brands_paypal',
    'ic_vue_brands_be',
    'ic_vue_brands_figma',
    'ic_vue_brands_messenger',
    'ic_vue_brands_facebook',
    'ic_vue_brands_framer',
    'ic_vue_brands_whatsapp',
    'ic_vue_brands_html3',
    'ic_vue_brands_zoom',
    'ic_vue_brands_ok',
    'ic_vue_brands_twitch',
    'ic_vue_brands_youtube',
    'ic_vue_brands_apple',
    'ic_vue_brands_android',
    'ic_vue_brands_slack',
    'ic_vue_brands_vuesax',
    'ic_vue_brands_blogger',
    'ic_vue_brands_photoshop',
    'ic_vue_brands_python',
    'ic_vue_brands_google',
    'ic_vue_brands_xd',
    'ic_vue_brands_illustrator',
    'ic_vue_brands_xiaomi',
    'ic_vue_brands_windows',
    'ic_vue_brands_snapchat',
    'ic_vue_brands_ui8',
    IconPickerSection({ title: 'Building' }),
    'ic_vue_building_building1',
    'ic_vue_building_buildings',
    'ic_vue_building_hospital',
    'ic_vue_building_building',
    'ic_vue_building_bank',
    'ic_vue_building_house',
    'ic_vue_building_courthouse',
    IconPickerSection({ title: 'Chart' }),
    'ic_vue_chart_diagram',
    'ic_vue_chart_graph',
    'ic_vue_chart_status_up',
    'ic_vue_chart_chart',
    'ic_vue_chart_trend_up',
    IconPickerSection({ title: 'Crypto' }),
    'ic_vue_crypto_dent',
    'ic_vue_crypto_icon',
    'ic_vue_crypto_decred',
    'ic_vue_crypto_ocean_protocol',
    'ic_vue_crypto_hedera_hashgraph',
    'ic_vue_crypto_binance_usd',
    'ic_vue_crypto_maker',
    'ic_vue_crypto_xrp',
    'ic_vue_crypto_harmony',
    'ic_vue_crypto_theta',
    'ic_vue_crypto_celsius_',
    'ic_vue_crypto_vibe',
    'ic_vue_crypto_augur',
    'ic_vue_crypto_graph',
    'ic_vue_crypto_monero',
    'ic_vue_crypto_aave',
    'ic_vue_crypto_dai',
    'ic_vue_crypto_litecoin',
    'ic_vue_crypto_tether',
    'ic_vue_crypto_thorchain',
    'ic_vue_crypto_nexo',
    'ic_vue_crypto_chainlink',
    'ic_vue_crypto_ethereum_classic',
    'ic_vue_crypto_usd_coin',
    'ic_vue_crypto_nem',
    'ic_vue_crypto_eos',
    'ic_vue_crypto_emercoin',
    'ic_vue_crypto_dash',
    'ic_vue_crypto_ontology',
    'ic_vue_crypto_ftx_token',
    'ic_vue_crypto_educare',
    'ic_vue_crypto_solana',
    'ic_vue_crypto_ethereum',
    'ic_vue_crypto_velas',
    'ic_vue_crypto_hex',
    'ic_vue_crypto_polkadot',
    'ic_vue_crypto_huobi_token',
    'ic_vue_crypto_polyswarm',
    'ic_vue_crypto_ankr',
    'ic_vue_crypto_enjin_coin',
    'ic_vue_crypto_polygon',
    'ic_vue_crypto_wing',
    'ic_vue_crypto_nebulas',
    'ic_vue_crypto_iost',
    'ic_vue_crypto_binance_coin',
    'ic_vue_crypto_kyber_network',
    'ic_vue_crypto_trontron',
    'ic_vue_crypto_stellar',
    'ic_vue_crypto_avalanche',
    'ic_vue_crypto_wanchain',
    'ic_vue_crypto_cardano',
    'ic_vue_crypto_okb',
    'ic_vue_crypto_stacks',
    'ic_vue_crypto_siacoin',
    'ic_vue_crypto_autonio',
    'ic_vue_crypto_civic',
    'ic_vue_crypto_zel',
    'ic_vue_crypto_quant',
    'ic_vue_crypto_tenx',
    'ic_vue_crypto_celo',
    'ic_vue_crypto_bitcoin',
    IconPickerSection({ title: 'Delivery' }),
    'ic_vue_delivery_package',
    'ic_vue_delivery_receive',
    'ic_vue_delivery_box1',
    'ic_vue_delivery_box',
    'ic_vue_delivery_truck',
    IconPickerSection({ title: 'Design' }),
    'ic_vue_design_bezier',
    'ic_vue_design_brush',
    'ic_vue_design_color_swatch',
    'ic_vue_design_scissors',
    'ic_vue_design_magicpen',
    'ic_vue_design_roller',
    'ic_vue_design_tool_pen',
    IconPickerSection({ title: 'Dev' }),
    'ic_vue_dev_code',
    'ic_vue_dev_hierarchy',
    'ic_vue_dev_relation',
    'ic_vue_dev_arrow',
    'ic_vue_dev_data',
    'ic_vue_dev_hashtag',
    IconPickerSection({ title: 'Education' }),
    'ic_vue_edu_planer',
    'ic_vue_edu_briefcase',
    'ic_vue_edu_award',
    'ic_vue_edu_glass',
    'ic_vue_edu_graduate_cap',
    'ic_vue_edu_calculator',
    'ic_vue_edu_note',
    'ic_vue_edu_magazine',
    'ic_vue_edu_pen',
    'ic_vue_edu_telescope',
    'ic_vue_edu_book',
    'ic_vue_edu_ruler_pen',
    'ic_vue_edu_todo',
    'ic_vue_edu_omega',
    'ic_vue_edu_bookmark',
    IconPickerSection({ title: 'Files' }),
    'ic_vue_files_folder_favorite',
    'ic_vue_files_folder',
    'ic_vue_files_folder_cloud',
    IconPickerSection({ title: 'Location' }),
    'ic_vue_location_map1',
    'ic_vue_location_map',
    'ic_vue_location_location',
    'ic_vue_location_global',
    'ic_vue_location_global_search',
    'ic_vue_location_routing',
    'ic_vue_location_discover',
    'ic_vue_location_radar',
    'ic_vue_location_global_edit',
    IconPickerSection({ title: 'Main' }),
    'ic_vue_main_cake',
    'ic_vue_main_reserve',
    'ic_vue_main_archive',
    'ic_vue_main_signpost',
    'ic_vue_main_coffee',
    'ic_vue_main_sport',
    'ic_vue_main_notification',
    'ic_vue_main_lamp_charge',
    'ic_vue_main_home',
    'ic_vue_main_judge',
    'ic_vue_main_timer',
    'ic_vue_main_lamp',
    'ic_vue_main_battery_charging',
    'ic_vue_main_calendar',
    'ic_vue_main_home_wifi',
    'ic_vue_main_tree',
    'ic_vue_main_battery_half',
    'ic_vue_main_send',
    'ic_vue_main_glass',
    'ic_vue_main_emoji_normal',
    'ic_vue_main_share',
    'ic_vue_main_trash',
    'ic_vue_main_milk',
    'ic_vue_main_lifebuoy',
    'ic_vue_main_broom',
    'ic_vue_main_gift',
    'ic_vue_main_clock',
    'ic_vue_main_emoji_happy',
    'ic_vue_main_home_safe',
    'ic_vue_main_crown',
    'ic_vue_main_cup',
    'ic_vue_main_emoji_sad',
    'ic_vue_main_pet',
    'ic_vue_main_flash',
    IconPickerSection({ title: 'Media' }),
    'ic_vue_media_microphone',
    'ic_vue_media_music',
    'ic_vue_media_voice',
    'ic_vue_media_image',
    'ic_vue_media_scissors',
    'ic_vue_media_mountains',
    'ic_vue_media_film',
    'ic_vue_media_photocamera',
    'ic_vue_media_film_play',
    'ic_vue_media_camera',
    'ic_vue_media_screenmirroring',
    'ic_vue_media_speaker',
    'ic_vue_media_play',
    'ic_vue_media_subtitle',
    'ic_vue_media_setting',
    IconPickerSection({ title: 'Messages' }),
    'ic_vue_messages_msg_favorite',
    'ic_vue_messages_direct',
    'ic_vue_messages_msg_notification',
    'ic_vue_messages_device_msg',
    'ic_vue_messages_edit',
    'ic_vue_messages_msgs',
    'ic_vue_messages_msg_text',
    'ic_vue_messages_letter',
    'ic_vue_messages_msg',
    'ic_vue_messages_msg_search',
    IconPickerSection({ title: 'Money' }),
    'ic_vue_money_bitcoin_refresh',
    'ic_vue_money_dollar',
    'ic_vue_money_archive',
    'ic_vue_money_coins',
    'ic_vue_money_discount',
    'ic_vue_money_recive',
    'ic_vue_money_card_send',
    'ic_vue_money_buy_crypto',
    'ic_vue_money_card_bitcoin',
    'ic_vue_money_buy_bitcoin',
    'ic_vue_money_ticket_star',
    'ic_vue_money_wallet',
    'ic_vue_money_send',
    'ic_vue_money_ticket_discount',
    'ic_vue_money_wallet_cards',
    'ic_vue_money_receipt_empty',
    'ic_vue_money_percentage',
    'ic_vue_money_math',
    'ic_vue_money_security_card',
    'ic_vue_money_wallet_money',
    'ic_vue_money_ticket',
    'ic_vue_money_card_receive',
    'ic_vue_money_wallet_empty',
    'ic_vue_money_transfer',
    'ic_vue_money_card_coin',
    'ic_vue_money_receipt_items',
    'ic_vue_money_tag',
    'ic_vue_money_receipt_discount',
    'ic_vue_money_card',
    IconPickerSection({ title: 'PC' }),
    'ic_vue_pc_charging',
    'ic_vue_pc_watch',
    'ic_vue_pc_headphone',
    'ic_vue_pc_gameboy',
    'ic_vue_pc_phone_call',
    'ic_vue_pc_setting',
    'ic_vue_pc_monitor',
    'ic_vue_pc_cpu',
    'ic_vue_pc_printer',
    'ic_vue_pc_bluetooth',
    'ic_vue_pc_wifi',
    'ic_vue_pc_game',
    'ic_vue_pc_speaker',
    'ic_vue_pc_phone',
    IconPickerSection({ title: 'People' }),
    'ic_vue_people_2persons',
    'ic_vue_people_person_tag',
    'ic_vue_people_person_search',
    'ic_vue_people_people',
    'ic_vue_people_person',
    IconPickerSection({ title: 'Security' }),
    'ic_vue_security_eye',
    'ic_vue_security_shield_security',
    'ic_vue_security_key',
    'ic_vue_security_alarm',
    'ic_vue_security_lock',
    'ic_vue_security_password',
    'ic_vue_security_radar',
    'ic_vue_security_shield_person',
    'ic_vue_security_shield',
    IconPickerSection({ title: 'Shop' }),
    'ic_vue_shop_cart',
    'ic_vue_shop_bag',
    'ic_vue_shop_barcode',
    'ic_vue_shop_bag1',
    'ic_vue_shop_shop',
    IconPickerSection({ title: 'Support' }),
    'ic_vue_support_star',
    'ic_vue_support_medal',
    'ic_vue_support_dislike',
    'ic_vue_support_like_dislike',
    'ic_vue_support_smileys',
    'ic_vue_support_heart',
    'ic_vue_support_like',
    IconPickerSection({ title: 'Transport' }),
    'ic_vue_transport_bus',
    'ic_vue_transport_airplane',
    'ic_vue_transport_train',
    'ic_vue_transport_ship',
    'ic_vue_transport_gas',
    'ic_vue_transport_car',
    'ic_vue_transport_car_wash',
    IconPickerSection({ title: 'Type' }),
    'ic_vue_type_link2',
    'ic_vue_type_text',
    'ic_vue_type_paperclip',
    'ic_vue_type_textalign_left',
    'ic_vue_type_translate',
    'ic_vue_type_textalign_right',
    'ic_vue_type_link',
    'ic_vue_type_textalign_center',
    'ic_vue_type_textalign_justifycenter',
    IconPickerSection({ title: 'Weather' }),
    'ic_vue_weather_wind',
    'ic_vue_weather_cloud',
    'ic_vue_weather_flash',
    'ic_vue_weather_moon',
    'ic_vue_weather_drop',
    'ic_vue_weather_cold',
    'ic_vue_weather_sun',
  ];
}
