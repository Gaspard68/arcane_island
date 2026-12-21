<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** 2.231 : le village devient une vraie Base commune : session multijoueur du village, autorisations des visiteurs, marché de 5 stands. */
return new class extends Migration
{
    public function up(): void
    {
        // 2.231.2 : chaque étape vérifie si elle a déjà été faite, pour finir la mise à jour même si une mise en ligne s'est arrêtée au milieu
        $add = function (string $table, array $cols, callable $fn) {
            $missing = array_values(array_filter($cols, fn ($c) => ! Schema::hasColumn($table, $c)));
            if ($missing) {
                Schema::table($table, fn (Blueprint $t) => $fn($t, $missing));
            }
        };
        $add('mp_sessions', ['village_id'], fn (Blueprint $t) => $t->unsignedBigInteger('village_id')->nullable()->index());
        $add('users', ['village_prev_session'], fn (Blueprint $t) => $t->unsignedBigInteger('village_prev_session')->nullable());
        $add('village_members', ['earned', 'adjoint', 'claimed_week'], function (Blueprint $t, array $m) {
            in_array('earned', $m, true) && $t->unsignedBigInteger('earned')->default(0);
            in_array('adjoint', $m, true) && $t->boolean('adjoint')->default(false);
            in_array('claimed_week', $m, true) && $t->unsignedInteger('claimed_week')->default(0);
        });
        // coffre commun, niveau du village, défi de la semaine, blason
        $add('villages', ['bank', 'xp', 'week', 'week_kills', 'emblem', 'color'], function (Blueprint $t, array $m) {
            in_array('bank', $m, true) && $t->text('bank')->nullable();
            in_array('xp', $m, true) && $t->unsignedBigInteger('xp')->default(0);
            in_array('week', $m, true) && $t->unsignedInteger('week')->default(0);
            in_array('week_kills', $m, true) && $t->unsignedInteger('week_kills')->default(0);
            in_array('emblem', $m, true) && $t->string('emblem', 16)->nullable();
            in_array('color', $m, true) && $t->string('color', 7)->nullable();
        });
        // demandes pour rejoindre un village (le chef et ses adjoints acceptent ou refusent)
        if (! Schema::hasTable('village_requests')) {
            Schema::create('village_requests', function (Blueprint $t) {
                $t->id();
                $t->foreignId('village_id')->constrained()->cascadeOnDelete();
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->timestamps();
                $t->unique(['village_id', 'user_id']);
            });
        }
        // tchat du village et livre d'or des visiteurs
        if (! Schema::hasTable('village_messages')) {
            Schema::create('village_messages', function (Blueprint $t) {
                $t->id();
                $t->foreignId('village_id')->constrained()->cascadeOnDelete();
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->boolean('book')->default(false);
                $t->string('text', 300);
                $t->timestamps();
                $t->index(['village_id', 'book', 'id']);
            });
        }
        if (! Schema::hasTable('village_passes')) {
            Schema::create('village_passes', function (Blueprint $t) {
                $t->id();
                $t->foreignId('village_id')->constrained()->cascadeOnDelete();
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->foreignId('by_id')->constrained('users')->cascadeOnDelete();
                $t->boolean('permanent')->default(false);
                $t->timestamp('expires_at')->nullable();
                $t->timestamps();
                $t->unique(['village_id', 'user_id']);
            });
        }
        if (! Schema::hasTable('village_stalls')) {
            Schema::create('village_stalls', function (Blueprint $t) {
                $t->id();
                $t->foreignId('village_id')->constrained()->cascadeOnDelete();
                $t->unsignedTinyInteger('slot');
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->text('items');
                $t->timestamps();
                $t->unique(['village_id', 'slot']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('village_messages');
        Schema::dropIfExists('village_requests');
        Schema::dropIfExists('village_stalls');
        Schema::table('villages', fn (Blueprint $t) => $t->dropColumn(['bank', 'xp', 'week', 'week_kills', 'emblem', 'color']));
        Schema::dropIfExists('village_passes');
        Schema::table('village_members', fn (Blueprint $t) => $t->dropColumn(['earned', 'adjoint', 'claimed_week']));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('village_prev_session'));
        Schema::table('mp_sessions', function (Blueprint $t) {
            $t->dropIndex(['village_id']);
            $t->dropColumn('village_id');
        });
    }
};
