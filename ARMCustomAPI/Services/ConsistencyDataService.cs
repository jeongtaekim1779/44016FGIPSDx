using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Services
{
    public class ConsistencyDataService : IConsistencyDataService
    {
        private readonly ApplicationDbContext _dbContext;

        public ConsistencyDataService(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        #region Implemented Methods (Interface Methods)
        public async Task RefreshConsistencyDataAsync()
        {
            using var transaction = await _dbContext.Database.BeginTransactionAsync();

            try
            {
                await DeleteAllConsistencyDetailsDataAsync();
                await DeleteConsistencySummaryDataAsync();
                await InsertDummyDataAsync();
                await transaction.CommitAsync();
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        public async Task<List<FGIP_CONSISTENCY_TAG_SUMMARY>> GetConsistencyTagSummary()
        {
            return await _dbContext.FGIP_CONSISTENCY_TAG_SUMMARY
                .Where(x => x.SUMMARY_DATE == _dbContext.FGIP_CONSISTENCY_TAG_SUMMARY.Max(y => y.SUMMARY_DATE))
                .OrderBy(x => x.CONFIG)
                .ToListAsync();
        }

        public async Task<List<FGIP_CONSISTENCY_TAG_DETAILS>> GetConsistencyTagDetails()
        {
            return await _dbContext.FGIP_CONSISTENCY_TAG_DETAILS.ToListAsync();
        }

        public async Task<List<FGIP_CONSISTENCY_TAG_DETAILS>> GetConsistencyTagDetailsByConfigAndDiscipline(string config, string discipline)
        {
            return await _dbContext.FGIP_CONSISTENCY_TAG_DETAILS
                                   .Where(x => x.CONFIG == config && x.DISCIPLINE == discipline)
                                   .OrderBy(x => x.NAME)
                                   .ToListAsync();
        }
        #endregion

        #region Private Methods
        // 1. 데이터 조회
        public async Task<IEnumerable<FGIP_CONSISTENCY_TAG_DETAILS>> GetAllDataAsync()
        {
            return await _dbContext.FGIP_CONSISTENCY_TAG_DETAILS.ToListAsync();  // 테이블 TABLEA의 모든 데이터를 비동기적으로 조회
        }

        // 2. 데이터 삭제
        public async Task DeleteAllConsistencyDetailsDataAsync()
        {
            await _dbContext.Database.ExecuteSqlRawAsync("DELETE FROM FGIP_CONSISTENCY_TAG_DETAILS");
        }

        public async Task DeleteConsistencySummaryDataAsync()
        {
            DateTime now = DateTime.Now;
            var removeData = _dbContext.FGIP_CONSISTENCY_TAG_SUMMARY
                .Where(x => x.SUMMARY_DATE == now.ToString("yyyy-MM-dd"));
            _dbContext.FGIP_CONSISTENCY_TAG_SUMMARY.RemoveRange(removeData);
        }

        // 3. 더미 데이터 삽입
        public async Task InsertDummyDataAsync()
        {
            // 1. Master Tag 기준 데이터
            var consistencyRawData = await _dbContext
                .FGIP_CONSISTENCY_TAG_DETAILS
                .FromSqlRaw(@"
                    SELECT TAGOBJ.OBID AS OBID
                        , TAGOBJ.OBJUID AS UID
                        , TAGOBJ.OBJNAME AS NAME
                        , TAGOBJ.CONFIG AS CONFIG
                        , TAGDISCIPLINEOBJ.OBJNAME AS DISCIPLINE
                        , '' AS SPID_YN
                        , '' AS S3D_YN
                    	, '' AS EXT_YN
                        , CASE WHEN TAGIGNOREYN.STRVALUE = 'True' THEN 'Y' ELSE 'N' END AS IGNORE_YN
                        , TAGIGNORECOMMENT.STRVALUE AS IGNORE_COMMENT
                    FROM DATAOBJ AS TAGOBJ
                        LEFT OUTER JOIN DATAOBJPR AS TAGIGNOREYN
                            ON TAGOBJ.OBID = TAGIGNOREYN.OBJOBID
                            AND TAGIGNOREYN.PROPERTYDEFUID = 'ARMTagIgnoreInconsistency'
                            AND TAGIGNOREYN.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        LEFT OUTER JOIN DATAOBJPR AS TAGIGNORECOMMENT
                            ON TAGOBJ.OBID = TAGIGNORECOMMENT.OBJOBID
                            AND TAGIGNORECOMMENT.PROPERTYDEFUID = 'ARMTagIgnoreComment'
                            AND TAGIGNORECOMMENT.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN DATAOBJPR AS TAGDISCIPLINE
                            ON TAGOBJ.OBID = TAGDISCIPLINE.OBJOBID
                            AND TAGDISCIPLINE.PROPERTYDEFUID = 'ARMSENADiscipline'
                            AND TAGDISCIPLINE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAOBJ AS TAGDISCIPLINEOBJ
                            ON TAGDISCIPLINE.STRVALUE = TAGDISCIPLINEOBJ.OBJUID
                            AND TAGDISCIPLINEOBJ.OBJDEFUID = 'EnumEnum'
                            AND TAGDISCIPLINEOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                    WHERE TAGOBJ.OBJDEFUID = 'FDWTAG'
                        AND TAGDISCIPLINEOBJ.OBJNAME IN ('Piping', 'Electrical', 'Instrument', 'Civil', 'Architecture', 'Machinery', 'Stationary', 'Fire Fighting')
                ").ToListAsync();

            var queryTagSPPIDRels = @"
                    SELECT DOCREV.CONFIG AS CONFIG
                	, DOCREV.OBJUID AS DOCUID
                	, DOCREVTAG.UID2 AS TAGUID
                	FROM DOCOBJ AS DOCREV
                		INNER JOIN DOCOBJPR AS DOCREVSTATE
                			ON DOCREV.OBID = DOCREVSTATE.OBJOBID
                			AND DOCREVSTATE.PROPERTYDEFUID = 'SPFRevState'
                			AND DOCREVSTATE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCREL DOCREVVER
                			ON DOCREV.OBJUID = DOCREVVER.UID1
                			AND DOCREVVER.DEFUID = 'SPFRevisionVersions'
                			AND DOCREVVER.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCOBJ AS DOCVER
                			ON DOCREVVER.UID2 = DOCVER.OBJUID
                            AND DOCVER.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCOBJPR AS DOCVERLATEST
                			ON DOCVER.OBID = DOCVERLATEST.OBJOBID
                			AND DOCVERLATEST.PROPERTYDEFUID = 'SPFIsDocVersionSuperseded'
                			AND DOCVERLATEST.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCOBJPR AS DOCVERTYPE
                			ON DOCVER.OBID = DOCVERTYPE.OBJOBID
                			AND DOCVERTYPE.PROPERTYDEFUID = 'SPFNDocType'
                			AND DOCVERTYPE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS DOCREVTAG
                			ON DOCREV.OBJUID = DOCREVTAG.UID1
                			AND DOCREVTAG.DEFUID = 'FDWDocRevTag'
                			AND DOCREVTAG.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                	WHERE DOCREV.OBJDEFUID = 'FDWDocumentRevision'
                		AND DOCREV.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		AND DOCREVSTATE.STRVALUE IN ('e1WORKING', 'e1CURRENT')
                		AND DOCVERLATEST.STRVALUE = 'False'
                		AND DOCVERTYPE.STRVALUE = 'Piping & Instrument Diagram'
                ";

            var resultTagSPPIDRels = await _dbContext
                .ConsistencyTagDocRel
                .FromSqlRaw(queryTagSPPIDRels)
                .ToListAsync();

            var queryTagSP3DRels = @"
                    SELECT DOCREV.CONFIG AS CONFIG
                	, DOCREV.OBJUID AS DOCUID
                	, DOCREVTAG.UID2 AS TAGUID
                	FROM DOCOBJ AS DOCREV
                		INNER JOIN DOCOBJPR AS DOCREVSTATE
                			ON DOCREV.OBID = DOCREVSTATE.OBJOBID
                			AND DOCREVSTATE.PROPERTYDEFUID = 'SPFRevState'
                			AND DOCREVSTATE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCREL DOCREVVER
                			ON DOCREV.OBJUID = DOCREVVER.UID1
                			AND DOCREVVER.DEFUID = 'SPFRevisionVersions'
                			AND DOCREVVER.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCOBJ AS DOCVER
                			ON DOCREVVER.UID2 = DOCVER.OBJUID
                		INNER JOIN DOCOBJPR AS DOCVERLATEST
                			ON DOCVER.OBID = DOCVERLATEST.OBJOBID
                			AND DOCVERLATEST.PROPERTYDEFUID = 'SPFIsDocVersionSuperseded'
                			AND DOCVERLATEST.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS DOCVERFILE
                			ON DOCVER.OBJUID = DOCVERFILE.UID2
                			AND DOCVERFILE.DEFUID = 'SPFFileComposition'
                			AND DOCVERFILE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAOBJ AS FILEOBJ
                			ON DOCVERFILE.UID1 = FILEOBJ.OBJUID
                			AND FILEOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS FILEEXT
                			ON FILEOBJ.OBJUID = FILEEXT.UID1
                			AND FILEEXT.DEFUID = 'SPFFileFileType'
                			AND FILEEXT.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS DOCREVTAG
                			ON DOCREV.OBJUID = DOCREVTAG.UID1
                			AND DOCREVTAG.DEFUID = 'FDWDocRevTag'
                			AND DOCREVTAG.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                	WHERE DOCREV.OBJDEFUID = 'FDWDocumentRevision'
                		AND DOCREV.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		AND DOCREVSTATE.STRVALUE IN ('e1WORKING', 'e1CURRENT')
                		AND DOCVERLATEST.STRVALUE = 'False'
                		AND FILEEXT.UID2 = 'FT_mdb2'
                ";

            var resultTagSP3DRels = await _dbContext
                .ConsistencyTagDocRel
                .FromSqlRaw(queryTagSP3DRels)
                .ToListAsync();

            var dictionaryTagSPPIDRels = resultTagSPPIDRels
                .GroupBy(item => (item.CONFIG, item.TAGUID))
                .ToDictionary(group => group.Key, group => group.First());
            var dictionaryTagSP3DRels = resultTagSP3DRels
                .GroupBy(item => (item.CONFIG, item.TAGUID))
                .ToDictionary(group => group.Key, group => group.First());
            foreach (var masterTagRow in consistencyRawData)
            {
                // UPDATE SPID_YN
                if (dictionaryTagSPPIDRels.ContainsKey((masterTagRow.CONFIG, masterTagRow.UID)))
                {
                    masterTagRow.SPID_YN = "Y";
                }
                else
                {
                    masterTagRow.SPID_YN = "N";
                }

                // UPDATE S3D_YN
                if (dictionaryTagSP3DRels.ContainsKey((masterTagRow.CONFIG, masterTagRow.UID)))
                {
                    masterTagRow.S3D_YN = "Y";
                }
                else
                {
                    masterTagRow.S3D_YN = "N";
                }

                // UPDATE EXT_YN
                if (masterTagRow.IGNORE_YN == "Y" || (masterTagRow.IGNORE_YN == "N" && masterTagRow.SPID_YN == "Y" && masterTagRow.S3D_YN == "Y"))
                {
                    masterTagRow.EXT_YN = "Y";
                }
                else
                {
                    masterTagRow.EXT_YN = "N";
                }
            }

            // FGIP_CONSISTENCY_TAG_DETAILS
            await _dbContext.FGIP_CONSISTENCY_TAG_DETAILS.AddRangeAsync(consistencyRawData);  // 더미 데이터 삽입

            // FGIP_CONSISTENCY_TAG_SUMMARY
            DateTime now = DateTime.Now;
            var groupedConsistencyRawData = consistencyRawData
                .GroupBy(r => new { r.CONFIG, r.DISCIPLINE })
                .Select(g => new FGIP_CONSISTENCY_TAG_SUMMARY
                 {
                    SUMMARY_DATE = now.ToString("yyyy-MM-dd"),
                    CONFIG = g.Key.CONFIG,
                    DISCIPLINE = g.Key.DISCIPLINE,
                    EXT_Y_COUNT = g.Count(x => x.EXT_YN == "Y"),
                    EXT_N_COUNT = g.Count(x => x.EXT_YN == "N"),
                    TOTAL_COUNT = g.Count()
                })
                .ToList();

            _dbContext.FGIP_CONSISTENCY_TAG_SUMMARY.AddRange(groupedConsistencyRawData);
            _dbContext.SaveChanges();

            await _dbContext.SaveChangesAsync();  // 변경 사항 저장
        }
        #endregion
    }
}
