package souvenirs;

import skadistats.clarity.event.Insert;
import skadistats.clarity.model.Entity;
import skadistats.clarity.model.StringTable;
import skadistats.clarity.processor.entities.Entities;
import skadistats.clarity.processor.entities.UsesEntities;
import skadistats.clarity.processor.reader.OnTickEnd;
import skadistats.clarity.processor.runner.Context;
import skadistats.clarity.processor.runner.SimpleRunner;
import skadistats.clarity.processor.stringtables.StringTables;
import skadistats.clarity.processor.stringtables.UsesStringTable;
import skadistats.clarity.source.InputStreamSource;

import java.io.BufferedInputStream;
import java.util.Map;
import java.util.TreeMap;

/**
 * Reads the start of a Midway of Madness replay from standard input and prints each hero's first souvenir,
 * one "hero souvenir seconds" line each. It stops as soon as every hero has one, so only the first part of
 * the replay has to be downloaded.
 */
@UsesEntities
@UsesStringTable("EntityNames")
public class StartSouvenirs {
    static final String HERO = "npc_dota_hero_", SOUVENIR = "item_dark_carnival_relic_";
    static final int GIVE_UP_SECONDS = 20 * 60;

    @Insert private Entities entities;
    @Insert private StringTables tables;
    private final Map<Integer, String> heroes = new TreeMap<>(), souvenirs = new TreeMap<>();
    private final Map<Integer, Integer> seconds = new TreeMap<>();
    private int nextCheck = 0;

    private String name(Entity e) {
        if (!e.hasProperty("m_pEntity.m_nameStringTableIndex")) return "";
        StringTable table = tables.forName("EntityNames");
        int index = e.getProperty("m_pEntity.m_nameStringTableIndex");
        return table != null && index >= 0 && table.hasIndex(index) ? table.getNameByIndex(index) : "";
    }

    @OnTickEnd
    public void onTickEnd(Context ctx, boolean synthetic) {
        if (ctx.getTick() < nextCheck) return;
        nextCheck = ctx.getTick() + 60; // about every two seconds
        int now = (int) (ctx.getTick() * ctx.getMillisPerTick() / 1000);
        entities.stream().forEach(e -> {
            String type = e.getDtClass().getDtName();
            if (type.startsWith("CDOTA_Unit_Hero_") && e.hasProperty("m_iPlayerID")) {
                String hero = name(e);
                if (hero.startsWith(HERO)) heroes.putIfAbsent(e.getProperty("m_iPlayerID"), hero.substring(HERO.length()));
            } else if (type.startsWith("CDOTA_Item") && e.hasProperty("m_iPlayerOwnerID")) {
                String item = name(e);
                Integer owner = e.getProperty("m_iPlayerOwnerID");
                if (item.startsWith(SOUVENIR) && owner >= 0 && souvenirs.putIfAbsent(owner, item.substring(SOUVENIR.length())) == null) seconds.put(owner, now);
            }
        });
        if (now > GIVE_UP_SECONDS || heroes.size() == 4 && souvenirs.keySet().containsAll(heroes.keySet())) finish();
    }

    private void finish() {
        heroes.forEach((player, hero) -> {
            if (souvenirs.containsKey(player)) System.out.println(hero + " " + souvenirs.get(player) + " " + seconds.get(player));
        });
        System.out.flush();
        Runtime.getRuntime().halt(0);
    }

    public static void main(String[] args) throws Exception {
        StartSouvenirs reader = new StartSouvenirs();
        new SimpleRunner(new InputStreamSource(new BufferedInputStream(System.in, 1 << 20))).runWith(reader);
        reader.finish();
    }
}
