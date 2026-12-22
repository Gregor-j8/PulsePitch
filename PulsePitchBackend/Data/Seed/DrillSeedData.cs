using PulsePitch.Models;

namespace PulsePitch.Data.Seed;

public static class DrillSeedData
{
    public static readonly Drill[] StarterDrills =
    {
        new Drill
        {
            Id = 1, Category = "Warm-up", Title = "Gate Dribbling",
            Description = "Players dribble freely and try to pass through as many gates as they can in 60 seconds. The coach changes the rule each round: inside of the foot only, sole rolls through the gate, weaker foot only, or a turn after each gate. Rest 30 seconds between rounds.",
            Setup = "20x20 yard grid with 8-10 gates made from two cones about 2 yards apart. One ball per player.",
            CoachingPoints = "Keep the head up between gates.\nTake smaller touches when approaching a gate.\nAccelerate away after passing through.",
            MinPlayers = 4, MaxPlayers = 24, DurationMinutes = 10, Equipment = "Balls, cones",
            VideoUrl = "https://www.youtube.com/watch?v=4Yjsblq8iHs",
        },
        new Drill
        {
            Id = 2, Category = "Warm-up", Title = "Partner Passing Activation",
            Description = "Partners pass back and forth and progress through a sequence every 45 seconds: two-touch inside foot, one-touch, check away and back to receive, then volleys from hand serves.",
            Setup = "Pairs facing each other 10 yards apart with one ball per pair.",
            CoachingPoints = "Receive on the back foot with open hips.\nLock the ankle on the pass.\nCall for the ball before it arrives.",
            MinPlayers = 2, MaxPlayers = 30, DurationMinutes = 10, Equipment = "Balls",
            VideoUrl = "https://www.youtube.com/watch?v=FlFyz_8sI8M",
        },
        new Drill
        {
            Id = 3, Category = "Passing", Title = "Triangle Passing with Follow",
            Description = "Player at cone A passes to B and follows the pass to B's cone. B lays the ball back, A plays it on to C, and the pattern continues around the triangle. Switch direction every two minutes.",
            Setup = "Three cones in a triangle 12 yards apart, with 2-4 players lined up at each cone and one ball.",
            CoachingPoints = "Pass to the far foot so the receiver can play forward.\nShow for the ball with an open body.\nTime the follow run so the lines stay balanced.",
            MinPlayers = 6, MaxPlayers = 12, DurationMinutes = 15, Equipment = "Balls, cones",
            VideoUrl = "https://www.youtube.com/watch?v=fxryN4HU6CI",
        },
        new Drill
        {
            Id = 4, Category = "Passing", Title = "Y Passing Pattern",
            Description = "The ball is played up the stem of the Y to a checking player, who sets it back and spins. The first player then plays a longer pass to one arm of the Y. Players follow their pass. Alternate left and right arms each rep.",
            Setup = "Cones in a Y shape: a 15 yard stem and two 10 yard arms. One player at each cone with extras at the start, plus two balls.",
            CoachingPoints = "Check away before checking to the ball.\nThe set pass should be firm and on the ground.\nCommunicate which arm the ball is going to.",
            MinPlayers = 6, MaxPlayers = 12, DurationMinutes = 15, Equipment = "Balls, cones",
            VideoUrl = "https://www.youtube.com/watch?v=NDNkqpo_lfM",
        },
        new Drill
        {
            Id = 5, Category = "Passing", Title = "Long Switch Between Boxes",
            Description = "Each box keeps the ball for at least three passes, then drives a long pass into the other box. The receiving box must control it inside their area. Add a defender in each box once the group is comfortable.",
            Setup = "Two 10x10 yard boxes about 35 yards apart, with 3 players in each box.",
            CoachingPoints = "Open up the body before the long pass.\nStrike through the lower half of the ball.\nFirst touch cushions and keeps the ball inside the box.",
            MinPlayers = 6, MaxPlayers = 12, DurationMinutes = 12, Equipment = "Balls, cones",
            VideoUrl = "https://www.youtube.com/watch?v=qQcq370Od8U",
        },
        new Drill
        {
            Id = 6, Category = "Possession", Title = "Rondo 4v1",
            Description = "Four players on the outside keep the ball from one defender in the middle. If the defender wins it or the ball leaves the square, the player who made the mistake becomes the new defender. Run several grids at once for larger groups.",
            Setup = "8x8 yard square per group of 5, with one ball per grid.",
            CoachingPoints = "Two touches maximum, progressing to one touch.\nMove along the line to create a passing angle.\nPlay the pass that splits the defender when it is on.",
            MinPlayers = 5, MaxPlayers = null, DurationMinutes = 12, Equipment = "Balls, cones",
            VideoUrl = "https://www.youtube.com/watch?v=c_nq0Ka_RWs",
        },
        new Drill
        {
            Id = 7, Category = "Possession", Title = "Rondo 5v2 with Split Passes",
            Description = "Five players keep the ball from two defenders. A pass that goes between the two defenders counts as one point. Defenders swap out after a win or 90 seconds.",
            Setup = "12x12 yard square with 7 players and one ball.",
            CoachingPoints = "Look for the split before the safe pass.\nThe players next to the ball offer short support.\nDefenders press together so the split is closed.",
            MinPlayers = 7, MaxPlayers = 7, DurationMinutes = 15, Equipment = "Balls, cones, bibs",
            VideoUrl = "https://www.youtube.com/watch?v=poJlrcHREQw",
        },
        new Drill
        {
            Id = 8, Category = "Possession", Title = "4v4 Plus 3 Positional Possession",
            Description = "Two teams of four play keep-away in the middle. Three neutral players, one at each end and one inside, always play with the team in possession. Ten consecutive passes scores a point.",
            Setup = "30x25 yard area with 11 players: two teams of 4 in bibs and 3 neutrals in another color.",
            CoachingPoints = "Spread wide and long when in possession.\nUse the end neutrals to change the point of attack.\nReact immediately when the ball is lost.",
            MinPlayers = 11, MaxPlayers = 11, DurationMinutes = 20, Equipment = "Balls, cones, 3 bib colors",
            VideoUrl = "https://www.youtube.com/watch?v=HK8v-f12wEU",
        },
        new Drill
        {
            Id = 9, Category = "Possession", Title = "Possession to Target Players",
            Description = "Two teams play 5v5 in the middle with a target player at each end line. A team scores by playing into its target and receiving the ball back, then keeps attacking toward the other target.",
            Setup = "40x30 yard area with a 5 yard end zone at each end for the targets.",
            CoachingPoints = "Look forward to the target first.\nSupport the target quickly so the lay-off is safe.\nDefenders block the passing lane to the target.",
            MinPlayers = 10, MaxPlayers = 14, DurationMinutes = 20, Equipment = "Balls, cones, bibs",
            VideoUrl = "https://www.youtube.com/watch?v=MHv79ckKACw",
        },
        new Drill
        {
            Id = 10, Category = "Dribbling", Title = "1v1 to the End Line",
            Description = "The defender passes to the attacker and closes them down. The attacker scores by dribbling over the defender's end line under control. Play 30 seconds or until the ball goes out, then rotate roles.",
            Setup = "15x10 yard channels, each with an attacker line and a defender line at opposite ends.",
            CoachingPoints = "Attack the defender's front foot.\nChange speed as well as direction.\nProtect the ball with the body after beating the defender.",
            MinPlayers = 4, MaxPlayers = 16, DurationMinutes = 15, Equipment = "Balls, cones",
            VideoUrl = "https://www.youtube.com/watch?v=ntI_-zfkHg4",
        },
        new Drill
        {
            Id = 11, Category = "Dribbling", Title = "Skill Move Square",
            Description = "Players start on the sides of a square, dribble to the center, perform the move the coach calls (step-over, scissor, Cruyff turn, drag-back), then exit through a different side and join that line.",
            Setup = "15x15 yard square with players spread across the four sides and one ball each.",
            CoachingPoints = "Sell the move with the shoulders.\nExplode out of the move in a new direction.\nScan to avoid collisions in the middle.",
            MinPlayers = 4, MaxPlayers = 20, DurationMinutes = 10, Equipment = "Balls, cones",
            VideoUrl = "https://www.youtube.com/watch?v=Sc_VlQXoEFg",
        },
        new Drill
        {
            Id = 12, Category = "Dribbling", Title = "Shield and Turn",
            Description = "A server passes into an attacker who has a defender tight behind them. The attacker shields the ball, then turns to dribble past one of two side cones. The defender tries to win the ball or push the attacker out.",
            Setup = "10x10 yard box with two cones on the far side, a server, an attacker and a defender.",
            CoachingPoints = "Get low with a wide base.\nKeep the arm out to feel where the defender is.\nTurn away from the side the defender commits to.",
            MinPlayers = 3, MaxPlayers = 12, DurationMinutes = 12, Equipment = "Balls, cones",
            VideoUrl = "https://www.youtube.com/watch?v=8BYJdzxpaQg",
        },
        new Drill
        {
            Id = 13, Category = "Finishing", Title = "Lay-off and Shoot",
            Description = "A midfielder passes into a striker standing at the top of the box. The striker lays the ball off, and the midfielder strikes first time at goal. Rotate positions every few shots.",
            Setup = "Penalty box and a full-size goal with a goalkeeper. A line of midfielders 25 yards out and a striker at the edge of the box.",
            CoachingPoints = "The lay-off should roll into the shooter's stride.\nStrike across the goalkeeper toward the far post.\nThe striker follows in for rebounds.",
            MinPlayers = 5, MaxPlayers = 14, DurationMinutes = 15, Equipment = "Balls, cones, goal",
            VideoUrl = "https://www.youtube.com/watch?v=FWgmQPyickw",
        },
        new Drill
        {
            Id = 14, Category = "Finishing", Title = "Crossing and Finishing",
            Description = "A wide player dribbles down the flank and crosses. Two attackers time runs to the near post and far post to finish. Alternate sides each rep.",
            Setup = "Half pitch with a full-size goal and goalkeeper, a wide line on each flank and two lines of attackers.",
            CoachingPoints = "Attackers arrive late and at speed, not waiting in the box.\nThe crosser looks up before delivering.\nAttack the ball at its highest point for headers.",
            MinPlayers = 6, MaxPlayers = 16, DurationMinutes = 15, Equipment = "Balls, cones, goal",
            VideoUrl = "https://www.youtube.com/watch?v=exC5UM0AKpw",
        },
        new Drill
        {
            Id = 15, Category = "Finishing", Title = "Rapid Fire Shooting",
            Description = "The coach stands beside the goal and serves balls one after another from different angles. Each shooter takes five shots in quick succession, then the next shooter goes.",
            Setup = "Edge of the penalty box with a full-size goal and goalkeeper. A supply of balls next to the coach.",
            CoachingPoints = "Set the feet quickly before each shot.\nAccuracy before power.\nReset to the starting spot after every shot.",
            MinPlayers = 3, MaxPlayers = 10, DurationMinutes = 10, Equipment = "Balls, goal",
            VideoUrl = "https://www.youtube.com/watch?v=6VWBz8T88iQ",
        },
        new Drill
        {
            Id = 16, Category = "Defending", Title = "1v1 Defending Channel",
            Description = "The attacker receives at one end and tries to dribble over the far line. The defender closes the space and tries to win the ball or force the attacker out of the side of the channel.",
            Setup = "20x10 yard channel with attacker and defender lines at opposite ends.",
            CoachingPoints = "Close the space quickly, then slow down as you arrive.\nStand side-on and show the attacker one way.\nTackle when the ball is away from the attacker's feet.",
            MinPlayers = 4, MaxPlayers = 16, DurationMinutes = 15, Equipment = "Balls, cones",
            VideoUrl = "https://www.youtube.com/watch?v=9aW9y3Lzt50",
        },
        new Drill
        {
            Id = 17, Category = "Defending", Title = "Pressing Triggers 6v4",
            Description = "Six players keep possession against four pressers. The pressers may only press together when a trigger happens: a poor touch, a backward pass, or a pass toward the sideline. Pressers score by winning the ball and making three passes.",
            Setup = "30x30 yard area with two teams in bibs.",
            CoachingPoints = "Press as a unit, not one at a time.\nCurve the run to cut off the next pass.\nRecognize the trigger out loud so teammates react.",
            MinPlayers = 10, MaxPlayers = 10, DurationMinutes = 15, Equipment = "Balls, cones, bibs",
            VideoUrl = "https://www.youtube.com/watch?v=T0zkMg0ftgs",
        },
        new Drill
        {
            Id = 18, Category = "Defending", Title = "Back Four Shifting",
            Description = "Five attackers pass the ball across the width of the field in front of a back four. The defenders shift together toward the ball, with the nearest defender pressing and the others covering. Attackers try to play a through ball into a gap.",
            Setup = "Half pitch with a full-size goal and goalkeeper, 4 defenders and 5 attackers.",
            CoachingPoints = "Keep the distance between defenders compact.\nThe nearest defender pressures and the others cover behind.\nDrop as a line when the passer has time to look up.",
            MinPlayers = 10, MaxPlayers = 12, DurationMinutes = 20, Equipment = "Balls, cones, bibs, goal",
            VideoUrl = "https://www.youtube.com/watch?v=XjvpoJ7kycQ",
        },
        new Drill
        {
            Id = 19, Category = "Transition", Title = "4v4 Transition to Counter Goals",
            Description = "Two teams play 4v4. When a team wins the ball, it has six seconds to score in one of the mini goals on the side it is attacking. If it doesn't score in time, play continues as normal.",
            Setup = "35x25 yard area with two mini goals on each end line.",
            CoachingPoints = "The first pass after winning the ball goes forward if possible.\nPlayers without the ball sprint to support the counter.\nThe team that lost the ball reacts immediately.",
            MinPlayers = 8, MaxPlayers = 10, DurationMinutes = 20, Equipment = "Balls, cones, bibs, 4 mini goals",
            VideoUrl = "https://www.youtube.com/watch?v=7rju14Gq_wI",
        },
        new Drill
        {
            Id = 20, Category = "Transition", Title = "2v1 Attack Then Recover",
            Description = "Two attackers attack one defender and the goal. As soon as the attack ends, the defender and a waiting partner attack the other way against one of the original attackers.",
            Setup = "30x20 yard area with a goal at each end, or full-size goals with goalkeepers.",
            CoachingPoints = "The ball carrier drives at the defender to commit them.\nThe support player stays wide to stretch the defender.\nSwitch mentally from attack to defense straight away.",
            MinPlayers = 6, MaxPlayers = 14, DurationMinutes = 15, Equipment = "Balls, cones, goals",
            VideoUrl = "https://www.youtube.com/watch?v=UJawWiRmGfc",
        },
        new Drill
        {
            Id = 21, Category = "Small-sided game", Title = "4v4 Small-Sided Game",
            Description = "A free 4v4 game to small goals with no goalkeepers. Play 4 minute games with 1 minute rest. Add conditions such as two-touch maximum or goals only counting after five passes.",
            Setup = "30x20 yard area with a small goal at each end.",
            CoachingPoints = "Spread out to create a diamond shape.\nLook for 1v1 chances to dribble.\nEveryone defends when the ball is lost.",
            MinPlayers = 8, MaxPlayers = 10, DurationMinutes = 20, Equipment = "Balls, cones, bibs, 2 small goals",
            VideoUrl = "https://www.youtube.com/watch?v=wq0BQCbQMTU",
        },
        new Drill
        {
            Id = 22, Category = "Small-sided game", Title = "Conditioned 7v7 Scrimmage",
            Description = "7v7 with goalkeepers, using one condition at a time that matches the session topic, such as goals from crosses count double or every player must touch the ball before a shot.",
            Setup = "About half a full-size pitch with two goals and goalkeepers.",
            CoachingPoints = "Apply the session topic in a real game situation.\nThe coach stops play only for key teaching moments.\nRotate positions between games.",
            MinPlayers = 14, MaxPlayers = 16, DurationMinutes = 25, Equipment = "Balls, cones, bibs, 2 goals",
            VideoUrl = "https://www.youtube.com/watch?v=fntAyHqs1Gw",
        },
        new Drill
        {
            Id = 23, Category = "Set pieces", Title = "Corner Kick Routines",
            Description = "Practice two or three planned corner routines against a set of defenders: a near post flick-on, a far post delivery, and a short corner. Attackers start their runs on the taker's signal.",
            Setup = "Penalty box and full-size goal with a goalkeeper, a corner taker, 5-6 attackers and 4-6 defenders.",
            CoachingPoints = "Each attacker knows their run and target area.\nThe delivery must clear the first defender.\nOne player is assigned to the edge of the box for clearances.",
            MinPlayers = 10, MaxPlayers = 16, DurationMinutes = 15, Equipment = "Balls, goal, bibs",
            VideoUrl = "https://www.youtube.com/watch?v=8Vvk6okTvDE",
        },
        new Drill
        {
            Id = 24, Category = "Goalkeeping", Title = "Goalkeeper Handling and Footwork",
            Description = "The goalkeeper shuffles between two cones, then a server strikes a ball at different heights: chest, waist and along the ground. After each catch, the goalkeeper returns the ball and moves to the next cone.",
            Setup = "Goal with two cones 3 yards apart in front of the goal line. A server 12 yards out.",
            CoachingPoints = "Set the feet before the shot is taken.\nGet the body behind the ball.\nUse a W hand shape for high balls and scoop low balls into the chest.",
            MinPlayers = 2, MaxPlayers = 4, DurationMinutes = 15, Equipment = "Balls, cones, goal, gloves",
            VideoUrl = "https://www.youtube.com/watch?v=KdY7BFZeoCQ",
        },
        new Drill
        {
            Id = 25, Category = "Conditioning", Title = "Box-to-Box Runs with the Ball",
            Description = "Players dribble at high speed from one box to the other, take a shot or pass into a mini goal, then jog back. Repeat for several sets with rest between sets.",
            Setup = "Full pitch, or a 60 yard area, with a mini goal or target at each end.",
            CoachingPoints = "Keep the ball close even when tired.\nKeep good form on the recovery jog.\nThe coach sets the number of reps and the rest for the group's fitness level.",
            MinPlayers = 1, MaxPlayers = 20, DurationMinutes = 15, Equipment = "Balls, cones, mini goals",
            VideoUrl = "https://www.youtube.com/watch?v=KtQUW7z_VZs",
        },
    };
}
