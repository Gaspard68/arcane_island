<?php

namespace App\Http\Controllers;

use App\Support\AdminLog;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** 2.261 : les erreurs du jeu chez les joueurs. Le jeu les envoie, les rois les lisent pour réparer plus vite. */
class ClientErrorController extends Controller
{
    /** Au plus 300 erreurs différentes gardées : les plus anciennes partent. */
    public const KEEP = 300;

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'message' => ['required', 'string', 'max:2000'],
            'source' => ['nullable', 'string', 'max:2000'],
            'line' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'stack' => ['nullable', 'string', 'max:4000'],
            'version' => ['nullable', 'string', 'max:20'],
        ]);
        $message = mb_substr(trim($data['message']), 0, 300);
        // le fichier sans l'adresse du site ni ce qui suit « ? » (un même fichier, une même erreur)
        $source = mb_substr((string) preg_replace('#^https?://[^/]+|\?.*$#', '', (string) ($data['source'] ?? '')), 0, 200) ?: null;
        $line = $data['line'] ?? null;
        $hash = sha1($message.'|'.$source.'|'.$line);
        $row = [
            'stack' => isset($data['stack']) ? mb_substr($data['stack'], 0, 2000) : null,
            'version' => $data['version'] ?? null,
            'pseudo' => $request->user('sanctum')?->pseudo,
            'ua' => mb_substr((string) $request->userAgent(), 0, 200) ?: null,
            'updated_at' => now(),
        ];
        if (DB::table('client_errors')->where('hash', $hash)->exists()) {
            DB::table('client_errors')->where('hash', $hash)->update($row + ['count' => DB::raw('count + 1')]);
        } else {
            DB::table('client_errors')->insert($row + ['hash' => $hash, 'message' => $message, 'source' => $source, 'line' => $line, 'created_at' => now()]);
            $old = DB::table('client_errors')->orderByDesc('updated_at')->orderByDesc('id')->skip(self::KEEP)->take(1000)->pluck('id');
            DB::table('client_errors')->whereIn('id', $old)->delete();
        }

        return response()->json(['ok' => true]);
    }

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->isOwner(), 403, 'Réservé aux rois.');
        $rows = DB::table('client_errors')->orderByDesc('updated_at')->orderByDesc('id')->limit(100)->get();

        return response()->json([
            'errors' => $rows->map(fn ($e) => [
                'id' => (int) $e->id, 'message' => $e->message, 'source' => $e->source, 'line' => $e->line === null ? null : (int) $e->line,
                'stack' => $e->stack, 'version' => $e->version, 'pseudo' => $e->pseudo, 'ua' => $e->ua, 'count' => (int) $e->count,
                'first' => Carbon::parse($e->created_at)->getTimestampMs(), 'last' => Carbon::parse($e->updated_at)->getTimestampMs(),
            ])->all(),
            'total' => (int) DB::table('client_errors')->sum('count'),
        ]);
    }

    /** Effacer une erreur réparée (ou toutes, sans id). */
    public function clear(Request $request): JsonResponse
    {
        $me = $request->user();
        abort_unless($me->isOwner(), 403, 'Réservé aux rois.');
        $id = $request->integer('id');
        $n = $id ? DB::table('client_errors')->where('id', $id)->delete() : DB::table('client_errors')->delete();
        AdminLog::add($me, 'erreurs_effacees', null, ['nombre' => $n]);

        return response()->json(['ok' => true, 'deleted' => $n]);
    }
}
