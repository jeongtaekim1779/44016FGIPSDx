using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class DeleteDuplicateVIStatusController : ControllerBase
    {
        private readonly ILogger<DeleteDuplicateVIStatusController> _logger;
        private readonly ApplicationDbContext _dbContext;
        private readonly IConfiguration _configuration;

        public DeleteDuplicateVIStatusController(ILogger<DeleteDuplicateVIStatusController> logger, ApplicationDbContext dbContext, IConfiguration configuration)
        {
            _logger = logger;
            _dbContext = dbContext;
            _configuration = configuration;
        }

        [HttpPost("public")]
        public async Task<ActionResult<string>> Process()
        {
            List<DATAREL> relationshipsToDelete = await GetDuplicateVIStatusFromDB();

            if (relationshipsToDelete.Any())
            {
                _logger.LogInformation($"Attempt to delete {relationshipsToDelete.Count} relationships from SDx.");
                await deleteRelationships(relationshipsToDelete);
                _logger.LogInformation($"Successfully deleted.");
            }

            return Ok("");
        }

        private async Task<List<DATAREL>> GetDuplicateVIStatusFromDB()
        {
            List<string> defuidList = ["ARMCWPFDWTag", "ARMProcurementFDWTag", "ARM4DPipelineFDWTag", "ARM4DEquipmentFDWTag"];

            if (defuidList == null || defuidList.Count == 0)
                return new List<DATAREL>();

            var defuidsParam = string.Join("','", defuidList);

            var sql = $@"
                WITH Filtered AS (
                    SELECT *
                    FROM DATAREL
                    WHERE DEFUID IN ('{defuidsParam}')
                ),
                MultipleUID1 AS (
                    SELECT DEFUID, UID2
                    FROM Filtered
                    GROUP BY DEFUID, UID2
                    HAVING COUNT(DISTINCT UID1) > 1
                ),
                Ranked AS (
                    SELECT f.*,
                           ROW_NUMBER() OVER (PARTITION BY f.DEFUID, f.UID2 ORDER BY f.CREATIONDATE DESC) AS rn
                    FROM Filtered f
                    INNER JOIN MultipleUID1 m
                      ON f.DEFUID = m.DEFUID AND f.UID2 = m.UID2
                )
                SELECT *
                FROM Ranked
                WHERE rn > 1
                ORDER BY DEFUID, UID2, CREATIONDATE;";

            var result = await _dbContext.DATAREL
                .FromSqlRaw(sql)
                .AsNoTracking()
                .ToListAsync();

            return result;
        }

        private async Task deleteRelationships(List<DATAREL> relationships)
        {
            // _dbContext의 DbSet에서 삭제
            _dbContext.DATAREL.RemoveRange(relationships);

            await _dbContext.SaveChangesAsync();
        }
    }
}
