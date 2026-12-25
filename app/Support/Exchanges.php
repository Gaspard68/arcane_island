<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Tout ce qu'un joueur a échangé avec les autres : tables d'échange, marché, stands, enchères et courrier. */
class Exchanges
{
    /** Tables d'échange, marché et enchères d'un joueur. */
    public static function deals(int $id, Collection $names): Collection
    {
        $out = collect();
        $mine = fn (string $a, string $b) => fn ($q) => $q->where($a, $id)->orWhere($b, $id);
        foreach (DB::table('mp_trades')->whereIn('status', ['done', 'undone'])->where($mine('a_id', 'b_id'))->orderByDesc('id')->limit(60)->get() as $t) {
            [$me, $other] = (int) $t->a_id === $id ? ['a', 'b'] : ['b', 'a'];
            $out->push(['k' => 'echange', 'id' => (int) $t->id, 'who' => $names[$t->{$other.'_id'}] ?? '?', 'gave' => self::json($t->{$me.'_offer'}), 'got' => self::json($t->{$other.'_offer'}), 'undone' => $t->status === 'undone', 'at' => $t->updated_at]);
        }
        foreach (DB::table('market_listings')->where('status', 'sold')->where($mine('seller_id', 'buyer_id'))->orderByDesc('sold_at')->limit(60)->get() as $m) {
            $sold = (int) $m->seller_id === $id;
            $out->push(['k' => $sold ? 'vente' : 'achat', 'who' => $names[$sold ? $m->buyer_id : $m->seller_id] ?? '?', 'item' => ['kind' => $m->kind, 'key' => $m->item_key, 'level' => (int) $m->level, 'qty' => (int) $m->qty], 'gold' => (float) $m->price_gold, 'power' => (int) $m->price_power, 'at' => $m->sold_at]);
        }
        foreach (DB::table('auctions')->whereNotNull('settled_at')->where('bid', '>', 0)->where($mine('seller_id', 'bidder_id'))->orderByDesc('settled_at')->limit(40)->get() as $a) {
            $sold = (int) $a->seller_id === $id;
            $out->push(['k' => $sold ? 'vente' : 'achat', 'who' => $sold ? $a->bidder_pseudo : $a->seller_pseudo, 'item' => ['kind' => $a->kind, 'key' => $a->key, 'qty' => (int) $a->qty, 'label' => $a->label], 'gold' => (float) $a->bid, 'power' => 0, 'at' => $a->settled_at]);
        }

        return $out;
    }

    /** Ce que le joueur voit lui-même : en plus, les stands et le courrier entre joueurs (un cadeau encore emballé reste secret). */
    public static function forPlayer(User $u): Collection
    {
        $id = (int) $u->id;
        $names = User::pluck('pseudo', 'id');
        $out = self::deals($id, $names);
        foreach (DB::table('stalls')->whereNotNull('sold_at')->where(fn ($q) => $q->where('seller_id', $id)->orWhere('buyer_id', $id))->orderByDesc('sold_at')->limit(40)->get() as $s) {
            $sold = (int) $s->seller_id === $id;
            $out->push(['k' => $sold ? 'vente' : 'achat', 'who' => $sold ? $s->buyer_pseudo : $s->seller_pseudo, 'item' => ['kind' => $s->kind, 'key' => $s->key, 'qty' => (int) $s->qty, 'label' => $s->label], 'gold' => (float) $s->price, 'power' => 0, 'at' => $s->sold_at]);
        }
        foreach (DB::table('mails')->whereNotNull('from_user_id')->where(fn ($q) => $q->where('user_id', $id)->orWhere('from_user_id', $id))->where(fn ($q) => $q->where('gold', '>', 0)->orWhereNotNull('items'))->orderByDesc('id')->limit(60)->get() as $m) {
            $sent = (int) $m->from_user_id === $id;
            $shut = ! $sent && $m->wrap !== null && $m->claimed_at === null;
            $out->push(['k' => $sent ? 'envoi' : 'courrier', 'who' => $sent ? ($names[$m->user_id] ?? '?') : $m->from_pseudo, 'gold' => $shut ? 0 : (float) $m->gold, 'power' => 0, 'items' => $shut ? [] : self::json($m->items), 'shut' => $shut, 'at' => $m->created_at]);
        }

        return $out->sortByDesc('at')->values()->take(80);
    }

    public static function json(?string $v): array
    {
        $a = $v ? json_decode($v, true) : null;

        return is_array($a) ? $a : [];
    }
}
